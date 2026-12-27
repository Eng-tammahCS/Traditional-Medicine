import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Resolve the same extensionless local import Next resolves in the application.
const hook = registerHooks({
  resolve(name, context, next) {
    return next(name === './api' && context.parentURL?.endsWith('/lib/item-actions.ts') ? './api.ts' : name, context)
  },
})
const { saveDecision, saveItem, saveSafety, saveSource } = await import('../src/lib/item-actions.ts')
hook.deregister()

const draft = {
  id: '', title: '  المخطوطة  ', region: '', primaryCategoryId: 'category', subcategoryId: '',
  description: ' الوصف ', sourceIds: ['source'], keywords: ['الفهرس'], isIncomplete: false,
  status: 'DRAFT', authorId: 'ignored',
}
const warning = { severity: 'HIGH', text: 'راجع النسبة', id: 'local-only', authorId: 'ignored' }
const file = new File(['fixture'], 'مخطوطة.png', { type: 'image/png' })
const defaults = { item: draft, editContent: true, files: [], warnings: [], reason: '', submit: true, persisted() {} }

function trace(t, replies = []) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const headers = new Headers(init.headers)
    calls.push({
      path, method: init.method, match: headers.get('If-Match'),
      body: init.body instanceof FormData ? init.body : init.body && JSON.parse(init.body),
    })
    return replies.shift() ?? Response.json({})
  })
  return calls
}

test('Create first, attach only to the returned item, then submit against the last version', async (t) => {
  const calls = trace(t, [Response.json({ id: 'new', version: 1 })])
  const id = await saveItem({ ...defaults, warnings: [warning], files: [file] })
  assert.equal(id, 'new')
  assert.deepEqual(calls.map(({ path, match }) => [path, match]), [
    ['/api/v1/items', null], ['/api/v1/items/new/warnings', '"1"'],
    ['/api/v1/attachments/upload', '"2"'], ['/api/v1/items/new/submit', '"3"'],
  ])
  assert.deepEqual(calls[0].body, {
    title: 'المخطوطة', description: 'الوصف', primaryCategoryId: 'category', subcategoryId: null,
    region: null, keywords: ['الفهرس'], sourceIds: ['source'], isIncomplete: false,
  })
  assert.deepEqual(calls[1].body, { severity: 'HIGH', text: warning.text })
  const upload = calls[2].body
  assert.equal(upload.get('targetId'), id)
  assert.equal(upload.get('targetType'), 'KNOWLEDGE_ITEM')
  assert.equal(upload.get('rightsConfirmed'), 'true')
  assert.equal(upload.get('file').name, file.name)
})

test('A conflict stops the remaining uploads and submission without repeating the create', async (t) => {
  const calls = trace(t, [
    Response.json({ id: 'saved', version: 1 }),
    Response.json({ message: 'تغيّرت المادة' }, { status: 412 }),
  ])
  let key = ''
  await assert.rejects(saveItem({
    ...defaults, files: [file, file], persisted(id) { key = id },
  }), { status: 412 })
  assert.equal(key, 'saved')
  assert.equal(calls.length, 2)
})

test('A reviewed edit is one conditional PATCH, without a separate submit', async (t) => {
  const calls = trace(t, [Response.json({ id: 'item', version: 8 })])
  const item = { ...draft, status: 'PUBLISHED', id: 'item', version: 7 }
  await saveItem({ ...defaults, item, reason: 'تحديث الوصف' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'PATCH')
  assert.equal(calls[0].body.reason, 'تحديث الوصف')
  assert.equal(calls[0].match, '"7"')
})

test('A source upload uses the revision returned by the metadata save, including on partial success', async (t) => {
  const updatedAt = new Date(1000).toISOString()
  const calls = trace(t, [
    Response.json({ id: 'source', updatedAt }),
    Response.json({ message: 'مرفق غير صالح' }, { status: 415 }),
  ])
  let key = ''
  const source = { id: 'source', updatedAt: new Date(0).toISOString() }
  const fields = { title: 'عنوان', type: 'BOOK', author: '', url: '', year: null }
  await assert.rejects(saveSource(source, fields, true, file, (id) => { key = id }), { status: 415 })
  assert.equal(key, 'source')
  assert.equal(calls[0].match, JSON.stringify(source.updatedAt))
  assert.deepEqual(calls[0].body, { ...fields, author: null, url: null })
  assert.equal(calls[1].match, JSON.stringify(updatedAt))
  assert.equal(calls[1].body.get('targetType'), 'SOURCE')
  assert.equal(calls[1].body.get('targetId'), 'source')
})

test('Review, return, archive and publication map to independent authorized actions', async (t) => {
  const calls = trace(t)
  const note = 'تحديث الإسناد'
  const cases = [
    ['DRAFT', 'IN_REVIEW', 'submit', undefined],
    ['NEEDS_REVISION', 'IN_REVIEW', 'submit', undefined],
    ['IN_REVIEW', 'APPROVED', 'reviews', { decision: 'APPROVE', notes: note }],
    ['IN_REVIEW', 'NEEDS_REVISION', 'reviews', { decision: 'REQUEST_REVISION', notes: note }],
    ['IN_REVIEW', 'REJECTED', 'reviews', { decision: 'REJECT', notes: note }],
    ['APPROVED', 'PUBLISHED', 'publish', undefined],
    ['PUBLISHED', 'IN_REVIEW', 'return-to-review', { reason: note }],
    ['PUBLISHED', 'ARCHIVED', 'archive', { reason: note }],
  ]
  for (const [status, to, suffix, body] of cases) {
    await saveDecision({ id: 'item', version: 9, status }, to, note)
    assert.deepEqual(calls.pop(), { path: '/api/v1/items/item/' + suffix, method: 'POST', match: '"9"', body })
  }
  await assert.rejects(saveDecision({ id: 'item', status: 'APPROVED' }, 'PUBLISHED', ''), /نسخة/)
  assert.equal(calls.length, 0)
})

test('Completeness uses preparation or review permissions according to the current state', async (t) => {
  const calls = trace(t)
  const item = { id: 'item', version: 5, status: 'NEEDS_REVISION', isIncomplete: false }
  await saveSafety(item)
  await saveSafety({ ...item, status: 'IN_REVIEW', isIncomplete: true })
  assert.deepEqual(calls, [
    { path: '/api/v1/items/item', method: 'PATCH', match: '"5"', body: { isIncomplete: true } },
    { path: '/api/v1/items/item/incomplete', method: 'PATCH', match: '"5"', body: { isIncomplete: false } },
  ])
})
