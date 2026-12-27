import test from 'node:test'
import assert from 'node:assert/strict'
import { initialLibrary } from '../src/lib/seed.ts'
import { blank, publicResults, published } from '../src/lib/catalogue.ts'
import { canEnter } from '../src/lib/permissions.ts'
import {
  activityRows,
  notificationsFor,
  reviewHistory,
  searchRows,
  categoryRows,
} from '../src/features/overview/summary.ts'

const dataset = () => structuredClone(initialLibrary())
test('Only published records enter the public catalogue, regardless of filters', () => {
  const data = dataset()
  assert.equal(new Set(data.items.map((i) => i.status)).size, 7)
  assert.equal(new Set(data.users.map((i) => i.role)).size, 5)
  const publicIds = published(data.items).map((r) => r.id)
  assert.deepEqual(
    publicResults(data, { ...blank, status: 'DRAFT' }).map((r) => r.id),
    publicIds,
  )
  for (const item of data.items.filter((i) => i.status !== 'PUBLISHED')) {
    assert.ok(!publicIds.includes(item.id))
    assert.ok(!publicResults(data, { ...blank, q: item.title }).some((i) => i.id === item.id))
  }
})
test('Withdrawal removes the item from every search', () => {
  const data = dataset(),
    first = published(data.items)[0]
  assert.equal(publicResults(data, { ...blank, q: first.title }).length, 1)
  first.status = 'ARCHIVED'
  assert.equal(publicResults(data, { ...blank, q: first.title }).length, 0)
})
test('Diacritics, keywords, parent, child and location can be combined', () => {
  const data = dataset()
  assert.deepEqual(
    publicResults(data, {
      ...blank,
      keyword: 'المِيرمِـيّة',
      categoryId: 'medicinal-plants',
      subcategoryId: 'aromatics',
      region: 'فلسطين',
    }).map((i) => i.id),
    ['record-4'],
  )
  assert.equal(publicResults(data, { ...blank, q: 'الرُّمَّان' }).length, 1)
})
test('Source id and type must match the same reference', () => {
  const data = dataset()
  const filters = { ...blank, sourceId: 's3', sourceType: 'MANUSCRIPT' }
  assert.equal(publicResults(data, filters).length, 1)
  data.items[1].sourceIds.push('s1')
  assert.equal(publicResults(data, { ...filters, sourceType: 'BOOK' }).length, 0)
})
test('Date bounds and reverse chronology work without mutating the collection', () => {
  const data = dataset()
  const snapshot = structuredClone(data.items)
  const [first] = publicResults(data, blank)
  const day = first.createdAt.slice(0, 10)
  assert.equal(publicResults(data, { ...blank, from: day, to: day }).length, 1)
  assert.equal(publicResults(data, { ...blank, sort: 'oldest' }).at(-1).id, first.id)
  assert.deepEqual(data.items, snapshot)
})
test('Navigation separates administrator, publishing, authorship and clinical review', () => {
  for (const { role } of dataset().users) {
    assert.equal(canEnter('/settings', role), role === 'SYSTEM_ADMIN')
    assert.equal(canEnter('/users', role), role === 'SYSTEM_ADMIN')
    assert.equal(canEnter('/publishing', role), ['SYSTEM_ADMIN', 'CONTENT_MANAGER'].includes(role))
    assert.equal(canEnter('/items/new', role), ['RESEARCHER', 'CONTENT_MANAGER'].includes(role))
    assert.equal(canEnter('/items/record-1/edit', role), ['RESEARCHER', 'CONTENT_MANAGER'].includes(role))
    assert.equal(canEnter('/review-queue', role), role !== 'RESEARCHER')
    assert.equal(canEnter('/reports', role), role !== 'HEALTH_SPECIALIST')
  }
})
test('Review tallies include only decisions leaving the queue', () => {
  const data = dataset()
  const decisions = reviewHistory(data.items)
  assert.ok(decisions.length > 0)
  assert.ok(decisions.every((d) => d.actorId === 'reviewer'))
  assert.equal(activityRows(data).find((r) => r.user.id === 'reviewer').reviews, decisions.length)
  assert.equal(activityRows(data).find((r) => r.user.id === 'manager').reviews, 0)
})
test('Notification views are scoped to the selected user', () => {
  const data = dataset()
  assert.ok(notificationsFor(data, 'researcher').length > 0)
  assert.equal(notificationsFor(data, 'reviewer').length, 0)
})
test('Category and term rankings match the underlying fixtures', () => {
  const data = dataset()
  const top = categoryRows(data, true)[0]
  assert.equal(
    top.count,
    data.items.filter((i) => [i.primaryCategoryId, i.subcategoryId].includes(top.id)).length,
  )
  assert.deepEqual(searchRows(['  الورد', 'الورد', 'الرمان', ' '])[0], {
    id: 'الورد',
    count: 2,
    label: 'الورد',
  })
})
