import { Prisma, PrismaClient, User } from '@prisma/client';
import { hash } from 'bcryptjs';
import { isEmail } from 'class-validator';
import {
  ACCOUNT_ROLE_CODES, AccountRoleCode, INITIAL_HERITAGE_CATEGORIES,
  ITEM_STATUS_LABELS_AR, KnowledgeItemStatus as Status,
  normalizeArabicText, ROLE_LABELS_AR, RoleCode, ReviewDecision,
} from '@traditional-medicine/shared';

const db = new PrismaClient();
const demoAccounts: Record<AccountRoleCode, string> = {
  SYSTEM_ADMIN: 'admin',
  CONTENT_MANAGER: 'manager',
  RESEARCHER: 'researcher',
  SCIENTIFIC_REVIEWER: 'reviewer',
  HEALTH_SPECIALIST: 'specialist',
};

async function seed() {
  const demo = process.env.SEED_DEMO === 'true';
  if (demo && process.env.NODE_ENV === 'production') throw Error('البيانات التجريبية ممنوعة في الإنتاج.');
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || (demo ? 'admin@example.test' : '')).trim().toLowerCase();
  const password = process.env.SEED_PASSWORD ?? '';
  if (!isEmail(adminEmail) || password.trim().length < 12 || Buffer.byteLength(password) > 72) {
    throw Error('اضبط SEED_ADMIN_EMAIL وSEED_PASSWORD (12 حرفًا على الأقل وبحد أقصى 72 بايت).');
  }
  const roles: readonly AccountRoleCode[] = demo ? ACCOUNT_ROLE_CODES : [RoleCode.SYSTEM_ADMIN];
  const hashes = await Promise.all(roles.map(() => hash(password, 12)));
  await db.$transaction(async tx => {
    for (const code of Object.values(RoleCode)) {
      const nameAr = ROLE_LABELS_AR[code];
      await tx.role.upsert({ where: { code }, create: { code, nameAr }, update: {} });
    }
    for (const category of INITIAL_HERITAGE_CATEGORIES) {
      await tx.category.upsert({ where: { slug: category.slug }, create: category, update: {} });
    }
    const accounts = new Map<AccountRoleCode, User>();
    for (const [index, role] of roles.entries()) {
      const email = role === RoleCode.SYSTEM_ADMIN ? adminEmail : demoAccounts[role] + '@example.test';
      const user = await tx.user.upsert({
        where: { email },
        create: { email, fullName: ROLE_LABELS_AR[role], passwordHash: hashes[index], role: { connect: { code: role } } },
        update: {}, include: { role: true },
      });
      if (user.role.code !== role) throw Error('دور حساب التهيئة الحالي لا يطابق الدور المطلوب.');
      accounts.set(role, user);
    }
    if (demo) await seedItems(tx, accounts);
  }, { timeout: 30000 });
}

async function seedItems(tx: Prisma.TransactionClient, users: Map<AccountRoleCode, User>) {
  const authorId = users.get(RoleCode.RESEARCHER)!.id;
  const reviewerId = users.get(RoleCode.SCIENTIFIC_REVIEWER)!.id;
  const managerId = users.get(RoleCode.CONTENT_MANAGER)!.id;
  const category = await tx.category.findUniqueOrThrow({ where: { slug: 'arabic-medical-manuscripts' } });
  const sourceTitle = 'فهرس المخطوطات العربية (مثال تدريبي)';
  const source = await tx.source.upsert({
    where: { id: 'd94577ce-be81-43cd-b786-d22810abac1e' },
    create: {
      id: 'd94577ce-be81-43cd-b786-d22810abac1e', type: 'MANUSCRIPT',
      createdById: authorId, title: sourceTitle, normalizedTitle: normalizeArabicText(sourceTitle),
    },
    update: {},
  });
  const keyword = await tx.keyword.upsert({
    where: { normalizedName: 'مخطوطات' }, update: {}, create: { name: 'مخطوطات', normalizedName: 'مخطوطات' },
  });
  for (const status of Object.values(Status)) {
    const slug = 'demo-' + status.toLowerCase().replaceAll('_', '-');
    if (await tx.knowledgeItem.findUnique({ where: { slug } })) continue;
    const title = 'نماذج الفهرسة في التراث العربي — ' + ITEM_STATUS_LABELS_AR[status];
    const description = 'سجل تدريبي يوضح أسلوب فهرسة عناوين المخطوطات وتصنيفها لأغراض التوثيق.';
    const decision = status === Status.NEEDS_REVISION ? ReviewDecision.REQUEST_REVISION
      : status === Status.REJECTED ? ReviewDecision.REJECT
      : status === Status.DRAFT || status === Status.IN_REVIEW ? null : ReviewDecision.APPROVE;
    const notes = status === Status.NEEDS_REVISION ? 'يرجى مراجعة الفهرس.'
      : status === Status.REJECTED ? 'تعذر توثيق النسبة.' : 'اكتملت مراجعة الفهرسة.';
    const archived = status === Status.ARCHIVED;
    const item = await tx.knowledgeItem.create({
      data: {
        title, description, slug, authorId, status, primaryCategoryId: category.id,
        normalizedTitle: normalizeArabicText(title), normalizedDescription: normalizeArabicText(description),
        sources: { create: { sourceId: source.id } }, keywords: { create: { keywordId: keyword.id } },
        publishedAt: status === Status.PUBLISHED ? new Date() : null,
        archivedAt: archived ? new Date() : null, archiveReason: archived ? 'انتهاء العرض التجريبي' : null,
        reviews: decision ? { create: { decision, notes, reviewerId } } : undefined,
        warnings: status === Status.PUBLISHED ? {
          create: { authorId: users.get(RoleCode.HEALTH_SPECIALIST)!.id, text: 'للدراسة التاريخية فقط.', severity: 'INFO' },
        } : undefined,
      },
    });
    const actorId = archived || status === Status.PUBLISHED ? managerId : decision ? reviewerId : authorId;
    await tx.itemRevision.create({ data: { itemId: item.id, actorId, toStatus: status, note: 'تهيئة مثال تدريبي' } });
    await tx.auditLog.create({ data: {
      actorId, action: 'ITEM_CREATED', entityType: 'KnowledgeItem', entityId: item.id, details: { demo: true, status },
    } });
    if (decision) await tx.notification.create({ data: { itemId: item.id, userId: authorId, message: notes } });
  }
}

seed()
  .then(() => console.log('اكتملت تهيئة البيانات.'))
  .catch(error => {
    console.error(error instanceof Prisma.PrismaClientKnownRequestError ? error.code : 'تعذرت التهيئة. راجع إعدادات البذور وقاعدة البيانات.');
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
