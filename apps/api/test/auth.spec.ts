import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ACCOUNT_ROLE_CODES, AuditAction, ROLE_LABELS_AR, RoleCode } from '@traditional-medicine/shared';
import { compare, hash } from 'bcryptjs';
import cookieParser from 'cookie-parser';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuditModule } from '../src/audit/audit.module';
import { AuthModule } from '../src/auth/auth.module';
import { sessionSeconds } from '../src/auth/session';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersModule } from '../src/users/users.module';

describe('Identity and access control over HTTP', () => {
  let app: INestApplication;
  const initialEnv = process.env;
  const password = randomBytes(18).toString('hex');
  const email = 'owner@example.org';
  const id = randomUUID();
  let passwordHash: string;
  const user = {
    id, fullName: 'مستخدم للاختبار', email, passwordHash: '',
    tokenVersion: 0, isActive: true, role: { code: RoleCode.SYSTEM_ADMIN },
  };
  const store = {
    role: {
      findMany: jest.fn(({ where }) => Object.values(RoleCode)
        .filter(code => where.code.in.includes(code))
        .map(code => ({ code, nameAr: ROLE_LABELS_AR[code] }))),
    },
    user: {
      create: jest.fn(),
      findUnique: jest.fn(({ where }) => {
        if (where.email && where.email !== user.email) return null;
        if (where.isActive && !user.isActive) return null;
        return user;
      }),
      count: jest.fn().mockResolvedValue(1),
      update: jest.fn(({ data }) => {
        if (data.tokenVersion) user.tokenVersion += data.tokenVersion.increment;
        if (data.role) user.role.code = data.role.connect.code;
        if (data.fullName) user.fullName = data.fullName;
        return user;
      }),
      updateMany: jest.fn(({ data }) => {
        user.passwordHash = data.passwordHash;
        user.tokenVersion += data.tokenVersion.increment;
        return { count: 1 };
      }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: randomUUID() }) },
    $transaction: jest.fn((fn: (tx: unknown) => unknown): unknown => fn(store)),
  };

  function api() {
    return request(app.getHttpServer());
  }

  async function bearer() {
    const response = await api().post('/auth/login')
      .send({ email, password, delivery: 'bearer' }).expect(200);
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body.accessToken).toEqual(expect.any(String));
    return 'Bearer ' + response.body.accessToken;
  }

  beforeAll(async () => {
    process.env = {
      ...initialEnv,
      JWT_SECRET: randomBytes(48).toString('base64url'),
      JWT_EXPIRES_IN: '1h',
      MAX_ATTACHMENT_SIZE_MB: '2',
      CORS_ORIGIN: 'https://portal.example.org',
    };
    passwordHash = await hash(password, 4);
    const mod = await Test.createTestingModule({
      imports: [PrismaModule, AuditModule, AuthModule, UsersModule],
    }).overrideProvider(PrismaService).useValue(store).compile();

    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(user, {
      fullName: 'مستخدم للاختبار', isActive: true, role: { code: RoleCode.SYSTEM_ADMIN },
      passwordHash, tokenVersion: 1,
    });
  });

  afterAll(async () => {
    await app?.close();
    process.env = initialEnv;
  });

  it('requires an authenticated active account on unmarked and restricted routes', async () => {
    await api().get('/auth/me').expect(401);
    await api().get('/users').set('Authorization', 'Bearer malformed').expect(401);
    const header = await bearer();
    user.isActive = false;
    await api().get('/auth/me').set('Authorization', header).expect(401);
    await api().post('/auth/login').send({ email, password }).expect(401);
    expect(store.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('checks the live role on each request and never exposes account secrets', async () => {
    const header = await bearer();
    user.role.code = RoleCode.RESEARCHER;
    const response = await api().get('/auth/me').set('Authorization', header).expect(200);
    expect(response.body.role).toBe(RoleCode.RESEARCHER);
    expect(response.body.maxAttachmentBytes).toBe(2 * 1024 * 1024);
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('tokenVersion');
    await api().get('/users').set('Authorization', header).expect(403);
    await api().get('/audit-logs').set('Authorization', header).expect(403);
    await api().patch('/auth/me/profile').set('Authorization', header)
      .send({ role: RoleCode.SYSTEM_ADMIN }).expect(400);
    expect(store.user.update).not.toHaveBeenCalled();
  });

  it('sets an HttpOnly cookie, rejects cross-origin writes and revokes all sessions at logout', async () => {
    const login = await api().post('/auth/login').send({ email: email.toUpperCase(), password }).expect(200);
    const cookie = login.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Max-Age=3600');
    expect(login.body).not.toHaveProperty('accessToken');
    expect(login.body.user).not.toHaveProperty('passwordHash');
    expect(login.body.user.maxAttachmentBytes).toBe(2 * 1024 * 1024);
    const key = cookie.split(';')[0];
    await api().get('/auth/me').set('Cookie', key).expect(200);
    await api().post('/auth/logout').set('Cookie', key).set('Origin', 'https://other.example.org').expect(403);
    await api().post('/auth/login').set('Origin', 'https://other.example.org').send({ email, password }).expect(403);
    const header = await bearer();
    await api().post('/auth/logout').set('Cookie', key).set('Origin', 'https://portal.example.org').expect(204);
    await api().get('/auth/me').set('Cookie', key).expect(401);
    await api().get('/auth/me').set('Authorization', header).expect(401);
    expect(store.auditLog.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ actorId: id, action: AuditAction.AUTH_LOGOUT }),
    }));
  });

  it('includes visitors in the six domain roles but excludes them from accounts and sessions', async () => {
    expect(Object.values(RoleCode)).toHaveLength(6);
    expect(ROLE_LABELS_AR[RoleCode.VISITOR]).toBe('زائر');
    expect(ACCOUNT_ROLE_CODES).toEqual(Object.values(RoleCode).filter(code => code !== RoleCode.VISITOR));
    const header = await bearer();
    const roles = await api().get('/users/roles').set('Authorization', header).expect(200);
    expect(roles.body.map(({ code }: { code: string }) => code)).toEqual(ACCOUNT_ROLE_CODES);
    await api().post('/users').set('Authorization', header)
      .send({ email: 'visitor@example.org', fullName: 'زائر تجريبي', password, role: RoleCode.VISITOR }).expect(400);
    await api().patch('/users/' + id).set('Authorization', header).send({ role: RoleCode.VISITOR }).expect(400);
    await api().get('/users').query({ role: RoleCode.VISITOR }).set('Authorization', header).expect(400);
    expect(store.user.create).not.toHaveBeenCalled();
    expect(store.user.update).not.toHaveBeenCalled();

    user.role.code = RoleCode.VISITOR;
    await api().get('/auth/me').set('Authorization', header).expect(401);
    const login = await api().post('/auth/login').send({ email, password }).expect(401);
    expect(login.headers['set-cookie']).toBeUndefined();
    expect(login.body).not.toHaveProperty('accessToken');
    expect(store.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('protects the last active admin and rejects null fields', async () => {
    const header = await bearer();
    const patch = (data: object) => api().patch('/users/' + id).set('Authorization', header).send(data);
    await patch({ isActive: false }).expect(409);
    await patch({ role: RoleCode.CONTENT_MANAGER }).expect(409);
    await patch({ isActive: null }).expect(400);
    await patch({}).expect(400);
    expect(store.user.update).not.toHaveBeenCalled();
    store.user.count.mockResolvedValueOnce(2);
    await patch({ role: RoleCode.CONTENT_MANAGER }).expect(200);
    await api().get('/auth/me').set('Authorization', header).expect(401);
    expect(store.auditLog.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ actorId: id, action: AuditAction.USER_UPDATED }),
    }));
  });

  it('requires the old password, checks UTF-8 length and invalidates existing sessions', async () => {
    const header = await bearer();
    const change = (currentPassword: string, newPassword: string) =>
      api().patch('/auth/me/password').set('Authorization', header).send({ currentPassword, newPassword });
    const next = randomBytes(20).toString('hex');
    await change('wrong', next).expect(400);
    await change(password, 'ع'.repeat(37)).expect(400);
    await change(password, password).expect(400);
    expect(store.user.updateMany).not.toHaveBeenCalled();
    await change(password, next).expect(204);
    expect(await compare(next, user.passwordHash)).toBe(true);
    await api().get('/auth/me').set('Authorization', header).expect(401);
    expect(store.auditLog.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: AuditAction.USER_PASSWORD_CHANGED }),
    }));
    expect(JSON.stringify(store.auditLog.create.mock.calls)).not.toContain(next);
  });
});

describe('session expiry configuration', () => {
  it('resolves seconds and rejects invalid durations at startup', () => {
    expect(sessionSeconds('8h')).toBe(28800);
    expect(sessionSeconds('90')).toBe(90);
    expect(() => sessionSeconds('0')).toThrow();
    expect(() => sessionSeconds('eight hours')).toThrow();
  });
});
