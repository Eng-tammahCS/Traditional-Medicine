import { api, send } from './api'
import type { Item, Source, Status, Warning } from './types'

type ItemRef = Pick<Item, 'id' | 'version'>
type SourceFields = Pick<Source, 'title' | 'type' | 'author' | 'year' | 'url'>

function match(version?: number | string) {
  if (version === undefined || version === '') throw new Error('نسخة السجل غير متاحة. أعد فتح الصفحة.')
  return { headers: { 'If-Match': '"' + version + '"' } }
}

async function upload(targetId: string, targetType: 'SOURCE' | 'KNOWLEDGE_ITEM', version: number | string | undefined, file: File) {
  const body = new FormData()
  body.set('targetId', targetId)
  body.set('targetType', targetType)
  body.set('rightsConfirmed', 'true')
  body.set('file', file)
  await api('/attachments/upload', { ...match(version), method: 'POST', body })
}

export async function saveSource(
  source: Source | undefined, fields: SourceFields, changed: boolean, file: File | null,
  persisted: (id: string) => void,
) {
  const body = { ...fields, author: fields.author || null, url: fields.url || null }
  type Saved = Pick<Source, 'id' | 'updatedAt'>
  let saved: Saved
  if (!source) saved = await send<Saved>('/sources', 'POST', body)
  else if (changed) saved = await send<Saved>('/sources/' + source.id, 'PATCH', body, match(source.updatedAt))
  else saved = source
  if (changed || !source) persisted(saved.id)
  if (file) await upload(saved.id, 'SOURCE', saved.updatedAt, file)
  return saved.id
}

async function addWarning(item: ItemRef, warning: Warning) {
  const { text, severity } = warning
  await send('/items/' + item.id + '/warnings', 'POST', { text, severity }, match(item.version))
}

export async function saveSafety(item: Item, warning?: Warning) {
  if (warning) return addWarning(item, warning)
  const suffix = item.status === 'IN_REVIEW' ? '/incomplete' : ''
  await send('/items/' + item.id + suffix, 'PATCH', { isIncomplete: !item.isIncomplete }, match(item.version))
}

const decisions = { APPROVED: 'APPROVE', NEEDS_REVISION: 'REQUEST_REVISION', REJECTED: 'REJECT' }

export async function saveDecision(item: Item, to: Exclude<Status, 'DRAFT'>, note: string) {
  const path = '/items/' + item.id
  const init = match(item.version)
  if (to === 'IN_REVIEW') {
    if (item.status === 'DRAFT' || item.status === 'NEEDS_REVISION')
      return send(path + '/submit', 'POST', undefined, init)
    return send(path + '/return-to-review', 'POST', { reason: note }, init)
  }
  if (to === 'PUBLISHED') return send(path + '/publish', 'POST', undefined, init)
  if (to === 'ARCHIVED') return send(path + '/archive', 'POST', { reason: note }, init)
  return send(path + '/reviews', 'POST', { decision: decisions[to], notes: note || undefined }, init)
}

// Each server write has its own transaction. Keep the ID on any partial success so
// a retry starts from the persisted record instead of creating a second draft.
export async function saveItem({
  item, editContent, warnings, files, submit, reason, persisted,
}: {
  item: Item
  editContent: boolean
  warnings: Warning[]
  files: File[]
  submit: boolean
  reason: string
  persisted: (id: string) => void
}) {
  const body = {
    title: item.title.trim(), description: item.description.trim() || null, region: item.region.trim() || null,
    primaryCategoryId: item.primaryCategoryId || null, subcategoryId: item.subcategoryId || null,
    sourceIds: item.sourceIds, keywords: item.keywords, isIncomplete: item.isIncomplete,
  }
  let saved: ItemRef = item
  if (!item.id || editContent) {
    saved = item.id
      ? await send<ItemRef>('/items/' + item.id, 'PATCH', { ...body, reason: reason || undefined }, match(item.version))
      : await send<ItemRef>('/items', 'POST', body)
    persisted(saved.id)
  }
  // Editing a reviewed item already returns it to review in the same transaction.
  if (item.status === 'APPROVED' || item.status === 'PUBLISHED') return saved.id
  let version = saved.version
  if (version === undefined) throw new Error('تعذّر تحديد نسخة المادة. أعد فتحها.')
  // Each successful direct warning or attachment advances the locked item exactly once.
  for (const warning of warnings) {
    await addWarning({ id: saved.id, version }, warning)
    version++
    persisted(saved.id)
  }
  for (const file of files) {
    await upload(saved.id, 'KNOWLEDGE_ITEM', version, file)
    version++
    persisted(saved.id)
  }
  if (submit) await send('/items/' + saved.id + '/submit', 'POST', undefined, match(version))
  return saved.id
}
