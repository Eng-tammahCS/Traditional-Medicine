import test from 'node:test'
import assert from 'node:assert/strict'
import { dirtyFields } from '../src/features/management/dirty-fields.ts'

test('Profile and role edits send only fields changed in the form', () => {
  const user = Object.freeze({
    id: 'person', fullName: 'حساب تجريبي', email: 'author@example.test',
    role: 'RESEARCHER', isActive: true,
  })
  const form = { fullName: user.fullName, email: user.email, role: user.role }
  assert.deepEqual(dirtyFields(user, form), {})
  const patch = dirtyFields(user, { ...form, role: 'SCIENTIFIC_REVIEWER' })
  assert.deepEqual(patch, { role: 'SCIENTIFIC_REVIEWER' })
  const current = { ...user, email: 'updated@example.test', isActive: false }
  assert.deepEqual({ ...current, ...patch }, { ...current, role: 'SCIENTIFIC_REVIEWER' })
})

test('Category patches preserve explicit clears, detaching a child and deactivation', () => {
  const category = {
    id: 'sub', parentId: 'main', nameAr: 'فرع', isActive: true, description: 'وصف',
  }
  const patch = dirtyFields(category, {
    parentId: null, nameAr: category.nameAr, description: '', isActive: false,
  })
  assert.deepEqual(patch, { parentId: null, description: '', isActive: false })
})
