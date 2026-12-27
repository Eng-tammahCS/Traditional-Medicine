import test from 'node:test'
import assert from 'node:assert/strict'
import { initialLibrary } from '../src/lib/seed.ts'
import { identityProblem } from '../src/lib/account.ts'
import { published } from '../src/lib/catalogue.ts'
import {
  changeStatus,
  contentChanged,
  currentItem,
  editable,
  hasText,
  logChange,
  needsEdit,
  safety,
  transitionRule,
  visible,
} from '../src/features/items/rules.ts'

function fixture(status = 'IN_REVIEW') {
  const data = structuredClone(initialLibrary())
  const item = data.items.find((row) => row.status === status)
  return { data, item, ...Object.fromEntries(data.users.map((user) => [user.id, user])) }
}

test('Account forms reject addresses that would fail sign-in and invisible names', () => {
  assert.equal(identityProblem('أحمد', 'user+new@example.test'), undefined)
  assert.equal(identityProblem('أحمد', 'invalid..user@example.test').field, 'email')
  assert.equal(identityProblem('ـ\u200c َ', 'user@example.test').field, 'fullName')
})

test('Review locks authorship, separates health advice from decisions and excludes inactive users', () => {
  const { item, reviewer, researcher, specialist, manager } = fixture()
  assert.equal(editable(item, researcher), false)
  assert.equal(safety(item, researcher), false)
  assert.equal(safety(item, specialist), true)
  assert.equal(transitionRule(item, specialist, 'APPROVED'), undefined)
  assert.equal(transitionRule(item, manager, 'PUBLISHED'), undefined)
  assert.equal(transitionRule(item, { ...reviewer, id: item.authorId }, 'APPROVED'), undefined)
  const disabled = { ...reviewer, isActive: false }
  assert.equal(visible(item, disabled), false)
  assert.equal(safety(item, disabled), false)
  assert.equal(transitionRule(item, disabled, 'APPROVED'), undefined)
})

test('Required text rejects formatting controls and isolated Arabic combining marks', () => {
  assert.equal(hasText('مُراجَع\u200c'), true)
  const { data, item, reviewer } = fixture()
  for (const note of [' ', 'ـ', '\u200c\u200f', ' َ ُ ']) {
    assert.equal(hasText(note), false)
    for (const to of ['NEEDS_REVISION', 'REJECTED']) {
      assert.throws(() => changeStatus(data, item, reviewer, to, note), /السبب/)
    }
  }
  assert.equal(item.status, 'IN_REVIEW')
})

test('Resubmission requires an edit after the latest request and preserves the original decision', () => {
  const { data, item, researcher, reviewer } = fixture()
  const originalName = reviewer.fullName
  changeStatus(data, item, reviewer, 'NEEDS_REVISION', 'أضف رقم الورقة.')
  assert.equal(data.notifications[0].userId, researcher.id)
  assert.match(data.notifications[0].message, /رقم الورقة/)
  reviewer.fullName = 'اسم آخر'
  assert.equal(item.revisions[0].actorName, originalName)
  assert.equal(needsEdit(item), true)
  assert.throws(() => changeStatus(data, item, researcher, 'IN_REVIEW', ''), /احفظ التعديلات/)
  assert.equal(contentChanged(item, { ...item, title: item.title + '  ' }), false)
  const keywords = item.keywords.map((word) => word + 'َ').reverse()
  assert.equal(contentChanged(item, { ...item, keywords }), false)
  assert.equal(contentChanged(item, { ...item, sourceIds: [...item.sourceIds, 's2'] }), true)
  assert.equal(contentChanged(item, { ...item, warnings: [{ id: 'new' }] }), true)
  assert.equal(contentChanged(item, { ...item, attachments: [{ id: 'new' }] }), true)
  item.description += ' الورقة ٣.'
  logChange(item, researcher, 'تعديل المادة')
  assert.equal(needsEdit(item), false)
  changeStatus(data, item, researcher, 'IN_REVIEW', '')
  changeStatus(data, item, reviewer, 'NEEDS_REVISION', 'أضف اسم المحقق.')
  assert.equal(needsEdit(item), true)
  assert.throws(() => changeStatus(data, item, researcher, 'IN_REVIEW', ''), /احفظ التعديلات/)
})

test('A revision id detects conflicting changes even when timestamps match', () => {
  const { data, item } = fixture('DRAFT')
  const previous = structuredClone(item)
  item.revisions[0].id = 'other-revision'
  assert.throws(() => currentItem(data, previous), /تغيّرت المادة/)
})

test('An incomplete draft, a foreign draft or a missing approval cannot be submitted or published', () => {
  const { data, item, researcher, manager } = fixture('DRAFT')
  assert.throws(() => changeStatus(data, item, { ...researcher, id: 'other' }, 'IN_REVIEW', ''))
  for (const patch of [{ title: '\u200b' }, { description: '' }, { sourceIds: [] }, { primaryCategoryId: '' }]) {
    assert.throws(() => changeStatus(data, { ...item, ...patch }, researcher, 'IN_REVIEW', ''), /استكمل/)
  }
  assert.throws(() => changeStatus(data, { ...item, status: 'APPROVED' }, manager, 'PUBLISHED', ''), /اعتماد/)
})

test('Publication, return to review, reapproval and emergency withdrawal preserve visibility boundaries', () => {
  const { data, item, manager, reviewer, admin } = fixture()
  const isPublic = () => published(data.items).includes(item)
  changeStatus(data, item, reviewer, 'APPROVED', '')
  assert.equal(isPublic(), false)
  changeStatus(data, item, manager, 'PUBLISHED', '')
  assert.equal(isPublic(), true)
  assert.throws(() => changeStatus(data, item, manager, 'IN_REVIEW', 'ـ'))
  changeStatus(data, item, manager, 'IN_REVIEW', 'تنقيح الفهرس')
  assert.equal(isPublic(), false)
  assert.equal(item.publishedAt, null)
  changeStatus(data, item, reviewer, 'APPROVED', '')
  changeStatus(data, item, manager, 'PUBLISHED', '')
  assert.throws(() => changeStatus(data, item, admin, 'ARCHIVED', '\u200b'))
  changeStatus(data, item, admin, 'ARCHIVED', 'صدرت نسخة منقحة.')
  assert.equal(isPublic(), false)
  assert.equal(item.revisions[0].note, 'صدرت نسخة منقحة.')
  assert.throws(() => changeStatus(data, item, manager, 'PUBLISHED', ''))
})
