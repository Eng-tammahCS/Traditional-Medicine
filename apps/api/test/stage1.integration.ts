import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import request from 'supertest';
import { configureApplication } from '../src/config/application';
import { PrismaService } from '../src/prisma/prisma.service';

jest.setTimeout(60_000);

// This suite writes records and an actual backup. Run only on a disposable local database.
function guardIntegrationEnvironment() {
  const env = process.env;
  const db = new URL(env.DATABASE_URL ?? 'file:///missing');
  if (env.NODE_ENV !== 'test' || env.SEED_DEMO !== 'true' || !env.SEED_PASSWORD ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(db.hostname) ||
      !/^\/[a-zA-Z0-9_]+_test$/.test(db.pathname) ||
      [...db.searchParams.keys()].some(key => key !== 'schema') ||
      (db.searchParams.get('schema') ?? 'public') !== 'public' ||
      !isAbsolute(env.STORAGE_UPLOADS_DIR ?? '') || !isAbsolute(env.STORAGE_BACKUPS_DIR ?? '')) {
    throw Error('يتطلب الاختبار قاعدة محلية ينتهي اسمها بـ _test وبيانات تجريبية ومسارات تخزين اختبار مطلقة.');
  }
  process.env.API_PREFIX = 'api/v1';
}

describe('Stage 1 • NestJS + PostgreSQL', () => {
  let app: INestApplication;
  let db: PrismaService;
  const prefix = '/api/v1';
  const token: Record<string, string> = {};
  const client = () => request(app.getHttpServer());
  const get = (path: string, role?: string) => {
    const req = client().get(prefix + path);
    return role ? req.set('Authorization', token[role]) : req;
  };
  const post = (path: string, role: string) => client().post(prefix + path).set('Authorization', token[role]);
  const patch = (path: string, role: string) => client().patch(prefix + path).set('Authorization', token[role]);
  const password = process.env.SEED_PASSWORD;
  const run = randomUUID();
  const reviewerEmail = 'review-' + run + '@example.test';
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTKsAAAAASUVORK5CYII=',
    'base64',
  );
  async function login(role: string, email = role + '@example.test') {
    const res = await client().post(prefix + '/auth/login').send({ email, password, delivery: 'bearer' }).expect(200);
    expect(typeof res.body.accessToken).toBe('string');
    token[role] = 'Bearer ' + res.body.accessToken;
  }

  beforeAll(async () => {
    guardIntegrationEnvironment();
    const { AppModule } = await import('../src/app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    db = app.get(PrismaService);
    await login('admin', process.env.SEED_ADMIN_EMAIL || 'admin@example.test');
    for (const role of ['manager', 'researcher', 'reviewer', 'specialist']) await login(role);
  });
  afterAll(async () => { await app?.close(); });

  it('serves the interactive docs and describes every registered API operation', async () => {
    await client().get('/api/docs').expect(200).expect(/swagger-ui/);
    const { body } = await client().get('/api/docs-json').expect(200);
    type Layer = { route?: { path: string; methods: Record<string, boolean> } };
    const stack: Layer[] = app.getHttpAdapter().getInstance().router.stack;
    const routes = stack.flatMap(({ route }) => {
      if (!route?.path.startsWith(prefix + '/')) return [];
      const path = route.path.replace(/:(\w+)/g, '{$1}');
      return Object.keys(route.methods).map(method => method + ' ' + path);
    });
    const documented = Object.keys(body.paths).flatMap(path => Object.keys(body.paths[path]).map(method => {
      const operation = body.paths[path][method];
      expect(operation.summary).toBeTruthy();
      const success = Object.keys(operation.responses).find(status => status.startsWith('2'));
      expect(success).toBeDefined();
      expect(operation.responses[success!].description).toBeTruthy();
      if (success !== '204') expect(operation.responses[success!].content).toBeDefined();
      return method + ' ' + path;
    }));
    expect(routes.length).toBeGreaterThan(40);
    expect(documented.sort()).toEqual(routes.sort());
    const references = JSON.stringify(body).matchAll(/"#\/components\/schemas\/([^"]+)"/g);
    for (const [, name] of references) expect(body.components.schemas[name]).toBeDefined();
  });

  it('limits anonymous access to published records and rejects extra query fields', async () => {
    await get('/items').expect(401);
    await get('/users', 'researcher').expect(403);
    await get('/public/items?status=APPROVED').expect(400);
    await get('/public/items?sort=invalid').expect(400);
    await get('/public/sources?selected=private').expect(400);
    await get('/public/sources?status=DRAFT').expect(400);
    await get('/public/items?from=2026-01-02&to=2026-01-01').expect(400);
    for (const suffix of ['draft', 'in-review', 'needs-revision', 'approved', 'rejected', 'archived']) {
      await get('/public/items/demo-' + suffix).expect(404);
    }
    const { body } = await get('/public/items/demo-published').expect(200);
    expect(body).toMatchObject({ hasAlert: true, keywords: ['مخطوطات'] });
    expect(JSON.stringify(body)).not.toMatch(/authorId|@example|reviews|reviewer|storageKey|normalized/);
    const page = await get('/public/items').query({ q: 'الفَهْرَسَة', keyword: 'مخطوطات', sourceType: 'MANUSCRIPT' }).expect(200);
    expect(page.body.items.map((item: { slug: string }) => item.slug)).toEqual(['demo-published']);
    expect(page.body.items[0].sourceCount).toBe(1);
    const categories = (await get('/public/categories').expect(200)).body;
    expect(categories.filter((c: { publishedCount: number }) => c.publishedCount > 0))
      .toEqual([expect.objectContaining({ id: body.primaryCategory.id, publishedCount: 1 })]);
    const sources = (await get('/public/sources?sourceType=MANUSCRIPT').expect(200)).body;
    expect(sources.total).toBe(1);
    expect(Object.keys(sources.items[0]).sort()).toEqual(['id', 'title', 'type']);
    expect((await get('/public/items').query({ q: '%' }).expect(200)).body.total).toBe(0);
  });

  it('locks edits, commits one concurrent approval, and hides the record and its file after withdrawal', async () => {
    const user = { fullName: 'مراجع اختباري', email: reviewerEmail, password, role: 'SCIENTIFIC_REVIEWER' };
    await post('/users', 'admin').send({ ...user, role: 'VISITOR' }).expect(400);
    const second = (await post('/users', 'admin').send(user).expect(201)).body;
    await login('second', reviewerEmail);
    const categories = (await get('/public/categories').expect(200)).body;
    const primaryCategoryId = categories.find((c: { parentId: string | null }) => !c.parentId).id;
    const source = (await post('/sources', 'researcher').send({ type: 'BOOK', title: 'الفهرس ' + run }).expect(201)).body;
    const draft = (await post('/items', 'researcher').send({ title: 'أوراق ' + run }).expect(201)).body;
    const path = '/items/' + draft.id;
    const publicPath = '/public' + path;
    const sourceChoices = async () => (await get('/public/sources')
      .query({ selected: source.id, sourceType: 'BOOK', pageSize: 1 }).expect(200)).body;
    expect(draft.status).toBe('DRAFT');
    await post(path + '/submit', 'researcher').expect(400);
    await patch(path, 'researcher').send({ primaryCategoryId, description: 'فهرس تجريبي', region: 'صنعاء' }).expect(200);
    await post(path + '/submit', 'researcher').expect(400);
    await patch(path, 'researcher').send({ sourceIds: [source.id], keywords: ['أرشيف', 'ارشيف'] }).expect(200);
    const upload = (rights: string) => post('/attachments/upload', 'researcher')
      .field('targetId', draft.id).field('targetType', 'KNOWLEDGE_ITEM').field('rightsConfirmed', rights)
      .attach('file', png, 'مخطوطة.png');
    await upload('false').expect(400);
    const attached = (await upload('true').expect(201)).body;
    expect(attached.originalName).toBe('مخطوطة.png');
    const file = '/public/attachments/' + attached.id;
    await get('/attachments/' + attached.id, 'reviewer').expect(404);
    await get('/sources/' + source.id, 'reviewer').expect(404);
    await get(file).expect(404);
    await post(path + '/submit', 'researcher').expect(201);
    await get('/attachments/' + attached.id, 'reviewer').expect(200);
    await get('/sources/' + source.id, 'reviewer').expect(200);
    await patch('/sources/' + source.id, 'researcher').send({ title: 'تعديل متزامن' }).expect(409);
    await patch(path, 'researcher').send({ title: 'تغيير غير مسموح' }).expect(409);
    await post(path + '/warnings', 'specialist').send({ severity: 'INFO', text: 'للتوثيق فقط' }).expect(201);
    expect((await get('/reviews/queue', 'reviewer').query({ q: run }).expect(200)).body.total).toBe(1);
    const review = (role: string) => post(path + '/reviews', role);
    await review('specialist').send({ decision: 'APPROVE' }).expect(403);
    await review('reviewer').send({ decision: 'REJECT' }).expect(400);
    await review('reviewer').send({ decision: 'REQUEST_REVISION', notes: 'ملاحظة خاصة' }).expect(201);
    await post(path + '/submit', 'researcher').expect(409);
    const before = (await get(path, 'researcher').expect(200)).body;
    const unchanged = await patch(path, 'researcher').send({
      description: before.description, primaryCategoryId: primaryCategoryId.toUpperCase(),
      keywords: ['أرشيف'], sourceIds: [source.id],
    }).expect(200);
    expect(unchanged.body.version).toBe(before.version);
    await patch('/sources/' + source.id, 'researcher').send({ title: source.title }).expect(200);
    await post(path + '/submit', 'researcher').expect(409);
    const notices = (await get('/notifications', 'researcher').expect(200)).body;
    const notice = notices.items.find((item: { message: string }) => item.message.includes('ملاحظة خاصة'));
    await patch('/notifications/' + notice.id + '/read', 'manager').expect(404);
    await patch('/notifications/' + notice.id + '/read', 'researcher').expect(200);
    await patch(path, 'researcher').send({ description: 'وصف محدّث للفهرس' }).expect(200);
    await post(path + '/submit', 'researcher').expect(201);
    const results = await Promise.all(['reviewer', 'second'].map(role =>
      review(role).send({ decision: 'APPROVE', notes: 'قرار داخلي' })));
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    expect(await db.review.count({ where: { itemId: draft.id, decision: 'APPROVE' } })).toBe(1);
    expect(await sourceChoices()).toMatchObject({ total: 0, selected: null, items: [] });
    await get(publicPath).expect(404);
    await get(file).expect(404);
    await post(path + '/publish', 'admin').expect(403);
    await post(path + '/publish', 'manager').expect(201);
    const detail = (await get(publicPath).expect(200)).body;
    expect(detail.hasAlert).toBe(true);
    expect(detail.keywords).toHaveLength(1);
    expect(detail.attachments[0].id).toEqual(attached.id);
    expect(await sourceChoices()).toMatchObject({ total: 1, selected: { id: source.id, type: 'BOOK' } });
    const sorted = async (sort: string, page = 1) => (await get('/public/items')
      .query({ sort, page, pageSize: 1 }).expect(200)).body.items[0];
    expect((await sorted('newest')).id).toBe(draft.id);
    expect((await sorted('oldest')).slug).toBe('demo-published');
    expect((await sorted('oldest', 2)).id).toBe(draft.id);
    expect((await sorted('title')).id).toBe(draft.id);
    expect(JSON.stringify(detail)).not.toMatch(/قرار داخلي|ملاحظة خاصة|@example|storageKey|authorId|reviewer/);
    expect((await get(file).expect(200).expect('Cache-Control', /no-store/)).body).toEqual(png);
    const query = { q: 'اوراق ' + run, region: 'صنعاء', sourceId: source.id, keyword: 'أرشيف', categoryId: primaryCategoryId };
    expect((await get('/public/items').query(query).expect(200)).body.total).toBe(1);
    await patch(path, 'manager').send({ title: 'سجل محدّث', reason: 'إعادة تدقيق العنوان' }).expect(200);
    expect(await sourceChoices()).toMatchObject({ total: 0, selected: null, items: [] });
    await get(file).expect(404);
    await get(publicPath).expect(404);
    await review('reviewer').send({ decision: 'APPROVE' }).expect(201);
    await post(path + '/publish', 'manager').expect(201);
    await post(path + '/archive', 'manager').send({ reason: '   ' }).expect(400);
    await post(path + '/archive', 'manager').send({ reason: 'انتهاء العرض' }).expect(201);
    await get(file).expect(404);
    await get(publicPath).expect(404);
    await get('/public/items/' + draft.slug).expect(404);
    expect(await sourceChoices()).toMatchObject({ total: 0, selected: null, items: [] });
    expect((await get('/public/items').query({ sourceId: source.id }).expect(200)).body.total).toBe(0);
    expect((await get(path + '/revisions', 'manager').expect(200)).body.total).toBeGreaterThan(8);
    await patch('/users/' + second.id, 'admin').send({ isActive: false }).expect(200);
    await get('/auth/me', 'second').expect(401);
    await client().post(prefix + '/auth/login').send({ email: reviewerEmail, password }).expect(401);
  });

  it('requires a fresh saved change in each revision round, including source-only corrections', async () => {
    const { body: source } = await post('/sources', 'researcher').send({ type: 'BOOK', title: 'النسخة الأولى' }).expect(201);
    const { body: draft } = await post('/items', 'researcher').send({
      title: 'توثيق مصدر', primaryCategoryId: (await get('/public/categories').expect(200)).body[0].id,
      sourceIds: [source.id], description: 'مثال للاختبار',
    }).expect(201);
    const path = '/items/' + draft.id;
    const submit = () => post(path + '/submit', 'researcher');
    const requestChanges = () => post(path + '/reviews', 'reviewer')
      .send({ decision: 'REQUEST_REVISION', notes: 'تحقق من بيانات المرجع' });
    await submit().expect(201);
    await requestChanges().expect(201);
    await patch('/sources/' + source.id, 'researcher').send({ title: 'النسخة الثانية' }).expect(200);
    await submit().expect(201);
    await requestChanges().expect(201);
    await submit().expect(409);
    await patch(path, 'researcher').send({ keywords: ['الفهرس'] }).expect(200);
    await submit().expect(201);
  });

  it('keeps a reasoned rejection terminal, private and recorded', async () => {
    const source = await db.source.findFirstOrThrow({ where: { items: { some: { item: { slug: 'demo-published' } } } } });
    const category = await db.category.findUniqueOrThrow({ where: { slug: 'arabic-medical-manuscripts' } });
    const { body: draft } = await post('/items', 'researcher').send({
      title: 'عينة مرفوضة ' + run, primaryCategoryId: category.id,
      sourceIds: [source.id], description: 'عينة اختبار توثيقية',
    }).expect(201);
    const path = '/items/' + draft.id;
    await post(path + '/submit', 'researcher').expect(201);
    const notes = 'نسبة غير موثقة';
    const rejected = await post(path + '/reviews', 'reviewer').send({ decision: 'REJECT', notes }).expect(201);
    expect(rejected.body.status).toBe('REJECTED');
    await post(path + '/publish', 'manager').expect(409);
    await post(path + '/submit', 'researcher').expect(409);
    await get('/public' + path).expect(404);
    const detail = (await get(path, 'researcher').expect(200)).body;
    expect(detail.reviews).toMatchObject([{ decision: 'REJECT', notes }]);
    const event = await db.auditLog.findFirstOrThrow({ where: { entityId: draft.id, action: 'ITEM_REVIEW_DECIDED' } });
    expect(event.details).toMatchObject({ to: 'REJECTED', note: notes, reviewerName: expect.any(String) });
    await expect(db.auditLog.update({ where: { id: event.id }, data: { details: {} } })).rejects.toThrow(/append-only/);
  });

  it('restricts the six aggregate reports and audit trail to the intended roles', async () => {
    for (const report of ['categories', 'in-review', 'publication', 'top-categories', 'search-terms', 'activity']) {
      await get('/reports/' + report, 'admin').expect(200);
      await get('/reports/' + report, 'researcher').expect(403);
    }
    await get('/reports/activity', 'manager').expect(403);
    const publication = (await get('/reports/publication', 'manager').expect(200)).body;
    const approved = await db.knowledgeItem.count({ where: { status: 'APPROVED' } });
    const published = await db.knowledgeItem.count({ where: { status: 'PUBLISHED' } });
    expect(publication).toEqual({ approved, published, total: approved + published });
    const terms = (await get('/reports/search-terms', 'admin').expect(200)).body;
    expect(terms.items).toContainEqual({ term: 'مخطوطات', count: expect.any(Number) });
    await get('/reports/mine', 'researcher').expect(200);
    await get('/reports/mine', 'reviewer').expect(200);
    await get('/audit-logs', 'manager').expect(403);
    await get('/audit-logs', 'admin').expect(200);
    expect(await db.auditLog.count({ where: { action: 'AUTH_LOGIN' } })).toBeGreaterThan(0);
  });

  it('limits personal decisions and marking all notifications as read to the current user', async () => {
    const decisions = '/reports/my-reviews';
    await get(decisions).expect(401);
    for (const role of ['admin', 'manager', 'researcher', 'specialist']) {
      await get(decisions, role).expect(403);
    }
    await get(decisions + '?decision=OTHER', 'reviewer').expect(400);
    const reviewer = await db.user.findUniqueOrThrow({ where: { email: 'reviewer@example.test' } });
    const own = await db.review.findMany({
      where: { reviewerId: reviewer.id, decision: 'REQUEST_REVISION' }, select: { id: true },
    });
    const { body } = await get(decisions, 'reviewer').query({ decision: 'REQUEST_REVISION', pageSize: 1 }).expect(200);
    expect(body.total).toBe(own.length);
    expect(body.items).toHaveLength(1);
    expect(own).toContainEqual({ id: body.items[0].id });
    expect(body.items[0].decision).toBe('REQUEST_REVISION');
    expect(body.items[0]).not.toHaveProperty('notes');

    const readAll = '/notifications/read-all';
    const inbox = async () => (await get('/notifications', 'researcher').expect(200)).body;
    const before = await inbox();
    expect(before.unread).toBeGreaterThan(0);
    await client().patch(prefix + readAll).expect(401);
    await patch(readAll, 'manager').expect(204);
    expect((await inbox()).unread).toBe(before.unread);
    await patch(readAll, 'researcher').expect(204);
    const read = await inbox();
    expect(read.unread).toBe(0);
    await patch(readAll, 'researcher').expect(204);
    expect(await inbox()).toEqual(read);
  });

  it('revokes an HttpOnly session on logout', async () => {
    const session = request.agent(app.getHttpServer());
    const result = await session.post(prefix + '/auth/login').send({ email: 'researcher@example.test', password }).expect(200);
    expect(result.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    expect(result.body.accessToken).toBeUndefined();
    await session.get(prefix + '/auth/me').expect(200);
    await session.post(prefix + '/auth/logout').expect(204);
    await get('/auth/me', 'researcher').expect(401);
  });

  // Keep this last so verify-stage1 can compare the restored snapshot with the final database.
  it('exports both the database and uploaded files, without serving the backup publicly', async () => {
    await post('/backups', 'manager').expect(403);
    await get('/backups').expect(401);
    const snapshot = (await post('/backups', 'admin').expect(201)).body;
    expect(snapshot.databaseBytes).toBeGreaterThan(0);
    expect(snapshot.attachmentCount).toBe(await db.attachment.count());
    expect((await get('/backups', 'admin').expect(200)).body.items[0]).toEqual(snapshot);
  });
});
