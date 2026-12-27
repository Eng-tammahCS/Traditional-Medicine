import type { Item, Library, Revision, Status } from '@/lib/types'

export const statusOrder: Status[] = [
  'DRAFT',
  'IN_REVIEW',
  'NEEDS_REVISION',
  'APPROVED',
  'PUBLISHED',
  'REJECTED',
  'ARCHIVED',
]

export const decisionLabels = {
  APPROVED: 'اعتماد علمي',
  NEEDS_REVISION: 'طلب تعديل',
  REJECTED: 'رفض المادة',
}
export type Decision = keyof typeof decisionLabels

export const number = new Intl.NumberFormat('ar-EG').format

export function notificationsFor(data: Library, userId: string) {
  return data.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function isReview(revision: Revision): revision is Revision & { toStatus: Decision } {
  return revision.fromStatus === 'IN_REVIEW' && Object.hasOwn(decisionLabels, revision.toStatus)
}

export function reviewHistory(items: Item[]) {
  return items
    .flatMap((item) => item.revisions.filter(isReview).map((revision) => ({ ...revision, item })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function tally(keys: string[]) {
  const map = new Map<string, number>()
  for (const key of keys) map.set(key, (map.get(key) ?? 0) + 1)
  return map
}

export function activityRows({ items, logs, users }: Library) {
  const authored = tally(items.map((i) => i.authorId))
  const decisions = tally(reviewHistory(items).map((r) => r.actorId))
  const actions = tally(logs.map((l) => l.actorId))
  return users
    .map((user) => ({
      user,
      items: authored.get(user.id) ?? 0,
      reviews: decisions.get(user.id) ?? 0,
      actions: actions.get(user.id) ?? 0,
    }))
    .sort((a, b) => b.actions - a.actions || a.user.fullName.localeCompare(b.user.fullName, 'ar'))
}

export function categoryRows({ items, categories }: Library, top: boolean) {
  const names = new Map(categories.map((c) => [c.id, c.nameAr]))
  const counts = tally(items.flatMap((i) => [i.primaryCategoryId, i.subcategoryId]))
  const rows = categories
    .map((c) => ({
      id: c.id,
      label: c.nameAr,
      count: counts.get(c.id) ?? 0,
      detail: c.parentId ? 'فرعي من ' + (names.get(c.parentId) ?? 'تصنيف سابق') : 'رئيسي',
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ar'))
  return top
    ? rows
        .filter((r) => r.count)
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
    : rows
}

export function searchRows(terms: string[]) {
  return Array.from(tally(terms.map((t) => t.trim()).filter(Boolean)), ([label, count]) => ({
    id: label,
    label,
    count,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'))
}
