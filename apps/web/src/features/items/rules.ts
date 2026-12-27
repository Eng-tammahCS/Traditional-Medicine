import {
  AUTHORIZED_STATE_TRANSITIONS,
  ITEM_STATUS_LABELS_AR,
  normalizeArabicText,
} from '@traditional-medicine/shared'
import type { Item, Library, Status, User } from '@/lib/types'

// Validate without changing the stored spelling, diacritics or joining controls.
export function hasText(value: string) {
  return /[^\s\p{C}\p{M}]/u.test(normalizeArabicText(value))
}

export function visible(item: Item, user: User) {
  if (!user.isActive) return false
  if (user.role === 'RESEARCHER') return item.authorId === user.id
  if (user.role === 'SCIENTIFIC_REVIEWER' || user.role === 'HEALTH_SPECIALIST') return item.status !== 'DRAFT'
  return user.role === 'CONTENT_MANAGER' || user.role === 'SYSTEM_ADMIN'
}

export const preparing = (item: Item) => item.status === 'DRAFT' || item.status === 'NEEDS_REVISION'
export const reviewed = (item: Item) => item.status === 'APPROVED' || item.status === 'PUBLISHED'
export const writer = (user: User) =>
  user.isActive && (user.role === 'CONTENT_MANAGER' || user.role === 'RESEARCHER')

export function editable(item: Item, user: User) {
  if (!user.isActive) return false
  if (user.role === 'CONTENT_MANAGER') return preparing(item) || reviewed(item)
  return user.role === 'RESEARCHER' && item.authorId === user.id && preparing(item)
}

export function safety(item: Item, user: User) {
  if (!user.isActive) return false
  return preparing(item)
    ? editable(item, user)
    : item.status === 'IN_REVIEW' &&
        ['CONTENT_MANAGER', 'SCIENTIFIC_REVIEWER', 'HEALTH_SPECIALIST'].includes(user.role)
}

export function transitionRule(item: Item, user: User, to: Status) {
  if (!user.isActive) return
  if (item.status === 'IN_REVIEW' && user.id === item.authorId) return
  if (preparing(item) && !editable(item, user)) return
  return AUTHORIZED_STATE_TRANSITIONS.find(
    (rule) =>
      rule.from === item.status && rule.to === to && rule.allowedRoles.some((role) => role === user.role),
  )
}

export function checks(data: Library, item: Item) {
  const active = data.categories.filter((category) => category.isActive)
  return [
    { field: 'item-title', label: 'عنوان المادة', ready: hasText(item.title) },
    {
      field: 'main-category',
      label: 'التصنيف الرئيسي',
      ready: active.some((c) => !c.parentId && c.id === item.primaryCategoryId),
    },
    ...(item.subcategoryId
      ? [
          {
            field: 'sub-category',
            label: 'التصنيف الفرعي',
            ready: active.some((c) => c.parentId === item.primaryCategoryId && c.id === item.subcategoryId),
          },
        ]
      : []),
    { field: 'description', label: 'الوصف المعرفي', ready: hasText(item.description) },
    {
      field: 'sources',
      label: 'مصدر واحد على الأقل',
      ready:
        item.sourceIds.length > 0 && item.sourceIds.every((key) => data.sources.some((s) => s.id === key)),
    },
  ]
}

export function currentItem(data: Library, previous: Item) {
  const item = data.items.find((row) => row.id === previous.id)
  if (
    !item ||
    item.status !== previous.status ||
    item.updatedAt !== previous.updatedAt ||
    item.revisions[0]?.id !== previous.revisions[0]?.id
  ) {
    throw new Error('تغيّرت المادة. أعد فتحها للاطلاع على آخر نسخة.')
  }
  return item
}

// Entries are prepended. A request from the latest round supersedes any earlier edits.
export function needsEdit(item: Item) {
  const latest = item.revisions[0]
  return (
    item.status === 'NEEDS_REVISION' &&
    (latest?.fromStatus !== 'NEEDS_REVISION' || latest.toStatus !== 'NEEDS_REVISION')
  )
}

function sameSet(a: string[], b: string[]) {
  const left = new Set(a)
  const right = new Set(b)
  return left.size === right.size && b.every((value) => left.has(value))
}

export function contentChanged(before: Item, after: Item) {
  return (
    before.title !== after.title.trim() ||
    before.description !== after.description.trim() ||
    before.region !== after.region.trim() ||
    before.primaryCategoryId !== after.primaryCategoryId ||
    before.subcategoryId !== after.subcategoryId ||
    before.isIncomplete !== after.isIncomplete ||
    !sameSet(before.sourceIds, after.sourceIds) ||
    !sameSet(before.keywords.map(normalizeArabicText), after.keywords.map(normalizeArabicText)) ||
    !sameSet(before.warnings.map((w) => w.id), after.warnings.map((w) => w.id)) ||
    !sameSet(before.attachments.map((f) => f.id), after.attachments.map((f) => f.id))
  )
}

export function logChange(item: Item, user: User, note: string, fromStatus: Status | null = item.status) {
  item.updatedAt = new Date().toISOString()
  item.revisions.unshift({
    id: crypto.randomUUID(),
    actorId: user.id,
    actorName: user.fullName,
    note,
    createdAt: item.updatedAt,
    fromStatus,
    toStatus: item.status,
  })
}

export function changeStatus(data: Library, item: Item, user: User, to: Status, note: string) {
  const from = item.status
  const rule = transitionRule(item, user, to)
  if (!rule || (rule.requiresNotesOrReason && !hasText(note)))
    throw new Error('تحقق من الإجراء والسبب المطلوب.')
  if (to === 'IN_REVIEW' && needsEdit(item))
    throw new Error('احفظ التعديلات المطلوبة قبل إعادة إرسال المادة للمراجعة.')
  if (to === 'PUBLISHED') {
    const lastDecision = chronological(item).find(
      (r) => r.fromStatus === 'IN_REVIEW' && r.toStatus !== 'IN_REVIEW',
    )
    if (lastDecision?.toStatus !== 'APPROVED') throw new Error('يلزم وجود قرار اعتماد علمي موثّق قبل النشر.')
  }
  if (
    ['IN_REVIEW', 'APPROVED', 'PUBLISHED'].includes(to) &&
    checks(data, item).some((check) => !check.ready)
  ) {
    throw new Error('استكمل الحقول الأساسية واربط مصدرًا قبل المتابعة.')
  }
  item.status = to
  logChange(item, user, note.trim() || ITEM_STATUS_LABELS_AR[to], from)
  item.publishedAt = to === 'PUBLISHED' ? item.updatedAt : null
  data.notifications.unshift({
    id: crypto.randomUUID(),
    userId: item.authorId,
    itemId: item.id,
    readAt: null,
    createdAt: item.updatedAt,
    message: ['المادة «' + item.title + '»', ITEM_STATUS_LABELS_AR[to], note.trim()]
      .filter(Boolean)
      .join(' · '),
  })
}

export function chronological(item: Item) {
  return [...item.revisions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function person(data: Library, userId: string) {
  return data.users.find((user) => user.id === userId)?.fullName || data.people?.[userId] || 'حساب سابق'
}

export function validAddress(address: string) {
  try {
    const url = new URL(address)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}
