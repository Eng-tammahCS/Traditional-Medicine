import { INestApplication, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { RoleCode, SourceType } from '@traditional-medicine/shared';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { AttachmentsModule } from '../src/attachments/attachments.module';
import { openFile } from '../src/attachments/attachment-file';
import { AuditModule } from '../src/audit/audit.module';
import { JwtAuthGuard, RolesGuard } from '../src/auth/auth.guards';
import { CategoriesModule } from '../src/categories/categories.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { SourcesModule } from '../src/sources/sources.module';

describe('Categories, sources and files', () => {
  const userId = randomUUID();
  const targetId = randomUUID();
  const attachmentId = randomUUID();
  const jwt = new JwtService({ secret: randomUUID() });
  const auth = 'Bearer ' + jwt.sign({ sub: userId, ver: 1 }, { expiresIn: '1h' });
  const item = { id: targetId, authorId: userId, status: 'DRAFT' };
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTKsAAAAASUVORK5CYII=',
    'base64',
  );
  const db = {
    user: { findUnique: jest.fn() },
    category: { findUnique: jest.fn(), create: jest.fn() },
    source: { create: jest.fn(), update: jest.fn() },
    attachment: { create: jest.fn(), findFirst: jest.fn() },
    knowledgeItem: { update: jest.fn().mockResolvedValue({ ...item, version: 2 }) },
    itemRevision: { create: jest.fn() },
    auditLog: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const previous = process.env;
  let dir: string;
  let app: INestApplication;
  function login(code: RoleCode) {
    db.user.findUnique.mockResolvedValue({ id: userId, role: { code }, isActive: true, tokenVersion: 1 });
  }
  function upload(rightsConfirmed = 'true', buffer = png, filename = 'scan.png') {
    return request(app.getHttpServer()).post('/attachments/upload').set('Authorization', auth)
      .field('targetType', 'KNOWLEDGE_ITEM').field('targetId', targetId)
      .field('rightsConfirmed', rightsConfirmed).attach('file', buffer, filename);
  }

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'tm-uploads-'));
    process.env = { ...previous, STORAGE_UPLOADS_DIR: dir, MAX_ATTACHMENT_SIZE_MB: '1' };
    db.$transaction.mockImplementation(work => work(db));
    db.attachment.create.mockResolvedValue({ id: attachmentId });
    const module = await Test.createTestingModule({
      imports: [PrismaModule, AuditModule, CategoriesModule, SourcesModule, AttachmentsModule],
    }).overrideProvider(PrismaService).useValue(db).compile();
    app = module.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(
      new JwtAuthGuard(reflector, jwt, app.get(PrismaService)), new RolesGuard(reflector),
    );
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  beforeEach(() => login(RoleCode.RESEARCHER));
  afterAll(async () => {
    process.env = previous;
    await app?.close();
    for (const key of await readdir(dir)) await unlink(join(dir, key));
    await rmdir(dir);
  });

  it('allows only an admin to add categories and rejects a third level', async () => {
    const create = () => request(app.getHttpServer()).post('/categories').set('Authorization', auth)
      .send({ nameAr: 'تصنيف', slug: 'category', parentId: targetId });
    await create().expect(403);
    login(RoleCode.SYSTEM_ADMIN);
    db.category.findUnique.mockResolvedValueOnce({ parentId: randomUUID(), isActive: true });
    await create().expect(400);
    expect(db.category.create).not.toHaveBeenCalled();
    db.category.findUnique.mockResolvedValueOnce({ parentId: null, isActive: true });
    db.category.create.mockResolvedValueOnce({ id: randomUUID() });
    await create().expect(201);
    expect(db.auditLog.create).toHaveBeenCalled();
  });

  it('validates source titles, types, URLs and Arabic normalization', async () => {
    const create = (data: object) => request(app.getHttpServer()).post('/sources')
      .set('Authorization', auth).send({ title: 'أَثَر', type: SourceType.BOOK, ...data });
    for (const data of [{ type: 'OTHER' }, { title: ' ' }, { url: 'javascript:void(0)' }]) {
      await create(data).expect(400);
    }
    db.source.create.mockResolvedValueOnce({ id: targetId });
    await create({}).expect(201);
    expect(db.source.create.mock.calls[0][0].data).toMatchObject({ normalizedTitle: 'اثر', createdById: userId });
  });

  it('refuses to edit a shared source linked to another author’s draft', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ createdById: userId }])
      .mockResolvedValueOnce([item, { ...item, authorId: randomUUID() }]);
    await request(app.getHttpServer()).patch('/sources/' + targetId)
      .set('Authorization', auth).send({ author: 'مؤلف' }).expect(403);
    expect(db.source.update).not.toHaveBeenCalled();
  });

  it.each([RoleCode.SCIENTIFIC_REVIEWER, RoleCode.HEALTH_SPECIALIST])(
    'applies the same draft visibility policy to direct and source attachments for %s',
    async role => {
      login(role);
      await upload().expect(403);
      db.attachment.findFirst.mockResolvedValueOnce(null);
      await request(app.getHttpServer()).get('/attachments/' + attachmentId)
        .set('Authorization', auth).expect(404);
      const submitted = { status: { not: 'DRAFT' } };
      expect(db.attachment.findFirst.mock.calls[0][0].where).toMatchObject({
        OR: [
          { item: submitted },
          { source: { items: { some: { item: submitted } } } },
        ],
      });
    },
  );

  it.each(['IN_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED', 'REJECTED'])(
    'blocks source edits and attachment writes when linked to %s',
    async status => {
      login(RoleCode.CONTENT_MANAGER);
      const linked = { ...item, status };
      db.$queryRaw.mockResolvedValueOnce([{ createdById: userId }])
        .mockResolvedValueOnce([item, linked]).mockResolvedValueOnce([linked]);
      await request(app.getHttpServer()).patch('/sources/' + targetId)
        .set('Authorization', auth).send({ author: 'مؤلف' }).expect(409);
      await upload().expect(409);
      expect(db.source.update).not.toHaveBeenCalled();
      expect(db.attachment.create).not.toHaveBeenCalled();
    },
  );

  it('rejects missing rights, forged MIME, oversized files, guests and foreign items', async () => {
    await upload('false').expect(400);
    await upload('true', Buffer.from('wrong signature')).expect(415);
    await upload('true', png, 'scan.exe').expect(415);
    await upload('true', Buffer.alloc(1024 * 1024 + 1)).expect(413);
    await request(app.getHttpServer()).post('/attachments/upload').expect(401);
    db.$queryRaw.mockResolvedValueOnce([{ ...item, authorId: randomUUID() }]);
    await upload().expect(403);
    expect(db.attachment.create).not.toHaveBeenCalled();
  });

  it('removes the file if the audit write fails', async () => {
    db.$queryRaw.mockResolvedValueOnce([item]);
    db.auditLog.create.mockRejectedValueOnce(new ServiceUnavailableException());
    await upload().expect(503);
    expect(await readdir(dir)).toEqual([]);
  });

  it('records a revision, protects file paths and verifies publication on every download', async () => {
    db.$queryRaw.mockResolvedValueOnce([item]);
    const { body } = await upload().expect(201);
    expect(body).toEqual({ id: attachmentId });
    const data = db.attachment.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ itemId: targetId, rightsConfirmed: true, sizeBytes: png.length });
    expect(data.storageKey).not.toContain('scan.png');
    expect(await readFile(join(dir, data.storageKey))).toEqual(png);
    expect(db.itemRevision.create.mock.calls[0][0].data.snapshot.attachmentId).toBe(attachmentId);

    const url = '/public/attachments/' + attachmentId;
    db.attachment.findFirst.mockResolvedValueOnce(data).mockResolvedValueOnce(null);
    const file = await request(app.getHttpServer()).get(url)
      .expect('Content-Type', 'image/png').expect('Cache-Control', /no-store/)
      .expect('Content-Disposition', /attachment/).expect('X-Content-Type-Options', 'nosniff')
      .expect(200);
    expect(file.body).toEqual(png);
    const published = { status: 'PUBLISHED' };
    expect(db.attachment.findFirst.mock.calls[0][0].where).toMatchObject({
      id: attachmentId, rightsConfirmed: true,
      OR: [
        { sourceId: null, item: published },
        { itemId: null, source: { items: { some: { item: published } } } },
      ],
    });
    await request(app.getHttpServer()).get(url).expect(404);
    await request(app.getHttpServer()).get('/attachments/' + attachmentId).expect(401);
    await expect(openFile({ ...data, storageKey: '../outside' })).rejects.toMatchObject({ status: 404 });
  });

  it('rejects stale item or source writes before saving or auditing anything', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ ...item, version: 2 }])
      .mockResolvedValueOnce([{ createdById: userId, updatedAt: new Date(100) }])
      .mockResolvedValueOnce([]);
    await upload().set('If-Match', '"1"').expect(412);
    await request(app.getHttpServer()).patch('/sources/' + targetId)
      .set('Authorization', auth).set('If-Match', '"' + new Date(0).toISOString() + '"')
      .send({ title: 'عنوان آخر' }).expect(412);
    expect(db.source.update).not.toHaveBeenCalled();
    expect(db.attachment.create).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it('links a source file only to its source and records the change for each draft', async () => {
    db.$queryRaw.mockResolvedValueOnce([{ createdById: userId, updatedAt: new Date(0) }])
      .mockResolvedValueOnce([item, { ...item, id: randomUUID() }]);
    await request(app.getHttpServer()).post('/attachments/upload').set('Authorization', auth)
      .set('If-Match', '"' + new Date(0).toISOString() + '"')
      .field('targetType', 'SOURCE').field('targetId', targetId)
      .field('rightsConfirmed', 'true').attach('file', png, 'scan.png').expect(201);
    const data = db.attachment.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ sourceId: targetId, rightsConfirmed: true });
    expect(data.itemId).toBeUndefined();
    expect(db.source.update.mock.calls[0][0].data.updatedAt.getTime()).toBeGreaterThan(0);
    expect(db.itemRevision.create).toHaveBeenCalledTimes(2);
  });
});
