import type { AuditAction } from '@traditional-medicine/shared'
import { allPages, api, ApiError, API_BASE } from './api'
import { ITEM_STATUS_LABELS_AR } from './types'
import type { Attachment, Backup, Category, Item, Library, Log, Notice, Revision, Source, User, Warning } from './types'

export const emptyLibrary: Library = {
  users: [], items: [], sources: [], categories: [], backups: [], logs: [], searches: [], notifications: [],
}
const auditLabels: Record<AuditAction, string> = {
  AUTH_LOGIN: 'تسجيل الدخول', AUTH_LOGOUT: 'تسجيل الخروج',
  USER_CREATED: 'إضافة حساب', USER_UPDATED: 'تعديل الحساب', USER_STATUS_CHANGED: 'تغيير حالة الحساب',
  USER_PASSWORD_CHANGED: 'تغيير كلمة المرور', CATEGORY_CREATED: 'إضافة تصنيف', CATEGORY_UPDATED: 'تعديل تصنيف',
  SOURCE_CREATED: 'إضافة مصدر', SOURCE_UPDATED: 'تعديل مصدر', ITEM_CREATED: 'إنشاء مسودة',
  ITEM_UPDATED: 'تعديل المادة', ITEM_SUBMITTED: 'إرسال للمراجعة', ITEM_REVIEW_DECIDED: 'قرار المراجعة',
  ITEM_PUBLISHED: 'نشر المادة', ITEM_RETURNED_TO_REVIEW: 'إعادة للمراجعة', ITEM_ARCHIVED: 'أرشفة المادة',
  WARNING_ADDED: 'إضافة محذور', ATTACHMENT_UPLOADED: 'رفع مرفق', BACKUP_EXPORTED: 'إنشاء نسخة احتياطية',
}
type Person = Pick<User, 'id' | 'fullName'>
type AuditEntry = Log & {
  action: AuditAction
  actor: Pick<Person, 'fullName'>
  details?: { from?: Item['status']; to?: Item['status']; note?: string }
}
type RawFile = Omit<Attachment, 'url'>
type SourceRow = Omit<Source, 'attachments' | 'url' | 'author'> & {
  attachments: RawFile[]; author: string | null; url: string | null
}
type History = Omit<Revision, 'note'> & { actor: Person; note: string | null; snapshot?: { reviewerName?: string } }
type ItemRow = Pick<Item, 'id' | 'title' | 'status' | 'publishedAt' | 'createdAt' | 'updatedAt' |
  'authorId' | 'isIncomplete' | 'version'> & {
  author: Person
  primaryCategoryId: string | null
  subcategoryId: string | null
  region: string | null
  description: string | null
  keywords: { keyword: { name: string } }[]
  warnings: (Warning & { author: Person })[]
  sources: { sourceId: string; source?: SourceRow }[]
  attachments?: RawFile[]
}

function file(row: RawFile): Attachment {
  return { ...row, url: API_BASE + '/attachments/' + encodeURIComponent(row.id) }
}

function toSource(row: SourceRow): Source {
  return { ...row, attachments: row.attachments.map(file), author: row.author ?? '', url: row.url ?? '' }
}

function toLog({ actor, actorId, action, entityId, id, createdAt, details }: AuditEntry): Log {
  const transition = details?.from && details.to
    ? ITEM_STATUS_LABELS_AR[details.from] + ' ← ' + ITEM_STATUS_LABELS_AR[details.to] : ''
  return {
    actorId, id, entityId, createdAt, actorName: actor.fullName,
    action: auditLabels[action] ?? action,
    detail: [transition, details?.note].filter(Boolean).join(' · '),
  }
}

async function readItems(section: string, id: string | undefined, signal: AbortSignal) {
  if (section === 'items' && id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return []
    try {
      return [await api<ItemRow>('/items/' + id, { signal })]
    } catch (error) {
      if (error instanceof ApiError && [400, 404].includes(error.status)) return []
      throw error
    }
  }
  if (['users', 'profile'].includes(section)) return []
  return allPages<ItemRow>(section === 'review-queue' ? '/reviews/queue' : '/items', signal)
}

export async function workspace(user: User, pathname: string, signal: AbortSignal): Promise<Library> {
  const [, section, id] = pathname.split('/')
  const settings = section === 'settings' && user.role === 'SYSTEM_ADMIN'
  const needsAccounts = settings || (section === 'users' && user.role === 'SYSTEM_ADMIN')
  const needsSources = ['items', 'sources', 'review-queue', 'publishing', 'warnings', 'settings'].includes(section)
  const [rows, categories, sources, users, logs, backups, notifications] = await Promise.all([
    readItems(section, id, signal),
    ['profile', 'users', 'notifications'].includes(section) ? [] : allPages<Category>('/categories', signal),
    needsSources ? allPages<SourceRow>('/sources', signal) : [],
    needsAccounts ? allPages<User>('/users', signal) : [user],
    settings ? allPages<AuditEntry>('/audit-logs', signal) : [],
    settings ? allPages<Backup>('/backups', signal) : [],
    section === 'notifications' || section === 'dashboard' ? allPages<Notice>('/notifications', signal) : [],
  ])
  const people: Record<string, string> = { [user.id]: user.fullName }
  const refs = new Map(sources.map((row) => [row.id, toSource(row)]))
  const history = section === 'items' && id && rows.length
    ? await allPages<History>('/items/' + id + '/revisions', signal) : []
  const revisions: Revision[] = history.map(({ id, actorId, actor, note, fromStatus, toStatus, createdAt, snapshot }) => ({
    id, actorId, fromStatus, toStatus, createdAt, note: note ?? '', actorName: snapshot?.reviewerName || actor.fullName,
  }))
  const items: Item[] = rows.map((row) => {
    people[row.author.id] = row.author.fullName
    for (const { author } of row.warnings) people[author.id] = author.fullName
    for (const { source } of row.sources) {
      if (source && !refs.has(source.id)) refs.set(source.id, toSource(source))
    }
    return {
      id: row.id, title: row.title, status: row.status, version: row.version, authorId: row.authorId,
      region: row.region ?? '', primaryCategoryId: row.primaryCategoryId ?? '', subcategoryId: row.subcategoryId ?? '',
      description: row.description ?? '', keywords: row.keywords.map(({ keyword }) => keyword.name),
      sourceIds: row.sources.map(({ sourceId }) => sourceId), warnings: row.warnings,
      attachments: (row.attachments ?? []).map(file), revisions, isIncomplete: row.isIncomplete,
      createdAt: row.createdAt, updatedAt: row.updatedAt, publishedAt: row.publishedAt,
    }
  })
  return {
    ...emptyLibrary, items, users, people, sources: [...refs.values()], backups, logs: logs.map(toLog),
    notifications: notifications.map((row) => ({ ...row, itemId: row.itemId ?? '' })),
    categories: categories.map((row) => ({ ...row, description: row.description ?? '' })),
  }
}
