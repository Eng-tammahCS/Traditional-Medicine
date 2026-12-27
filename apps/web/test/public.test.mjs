import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { previewCards, previewDetail, sourceParams } from '../src/lib/public-catalogue.ts'
import { cardsSchema, detailSchema, sourcesSchema } from '../src/lib/public-schema.ts'
import { initialLibrary } from '../src/lib/seed.ts'

const file = { id: randomUUID(), sizeBytes: 120, mimeType: 'image/png', storageKey: 'internal' }
const source = {
  id: randomUUID(), title: 'كتاب', type: 'BOOK', author: null, year: null, url: null,
  attachments: [file], createdById: 'internal',
}
const record = {
  id: randomUUID(), title: 'عنوان', publishedAt: new Date().toISOString(),
  primaryCategory: { id: randomUUID(), nameAr: 'تصنيف', slug: 'category' },
  subcategory: null, region: null, isIncomplete: false,
  warnings: [{ severity: 'INFO', text: 'تنبيه', authorId: 'internal' }],
  description: 'وصف', keywords: [], sources: [source], attachments: [file],
  summary: 'ملخص', sourceCount: 1, revisions: ['internal'],
}
const page = { page: 1, pageSize: 6, total: 1 }

test('SSR whitelists public fields even in related records and source options', () => {
  const detail = detailSchema.parse(record)
  assert.equal(detail.sources[0].attachments[0].id, file.id)
  assert.equal(detail.warnings[0].text, 'تنبيه')
  assert.ok(!JSON.stringify(detail).includes('internal'))
  const [card] = cardsSchema.parse({ ...page, items: [record] }).items
  assert.equal(card.summary, 'ملخص')
  assert.ok(!('description' in card || 'sources' in card || 'attachments' in card))
  const options = sourcesSchema.parse({ ...page, items: [source], selected: source })
  assert.deepEqual(Object.keys(options.selected).sort(), ['id', 'title', 'type'])
  assert.deepEqual(options.items[0], options.selected)
})

test('SSR rejects unpublished, incomplete or malformed API responses', () => {
  for (const status of ['DRAFT', 'IN_REVIEW', 'NEEDS_REVISION', 'APPROVED', 'REJECTED', 'ARCHIVED']) {
    const invalid = { ...record, status }
    assert.equal(detailSchema.safeParse(invalid).success, false)
    assert.equal(cardsSchema.safeParse({ ...page, items: [invalid] }).success, false)
  }
  assert.equal(detailSchema.safeParse({ ...record, publishedAt: null }).success, false)
  assert.equal(detailSchema.safeParse({ ...record, warnings: undefined }).success, false)
  assert.equal(detailSchema.safeParse({ ...record, attachments: [{ ...file, id: '../path' }] }).success, false)
})

test('preview still hides every non-published material and editor fields', () => {
  const data = initialLibrary()
  const cards = previewCards(data, data.items)
  for (const item of data.items) {
    const detail = previewDetail(data, item.id)
    assert.equal(Boolean(detail), item.status === 'PUBLISHED')
    assert.equal(cards.some((c) => c.id === item.id), Boolean(detail))
    if (detail) assert.doesNotMatch(JSON.stringify(detail), /"authorId"|"createdById"|"revisions"/)
  }
})

test('source picker retains a selected option outside its page and omits empty filters', () => {
  assert.deepEqual(Object.fromEntries(sourceParams('', '')), { page: '1', pageSize: '100' })
  assert.deepEqual(Object.fromEntries(sourceParams('BOOK', source.id, 2)), {
    page: '2', pageSize: '100', sourceType: 'BOOK', selected: source.id,
  })
})
