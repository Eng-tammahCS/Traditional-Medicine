import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const button = (root, name) => root.getByRole('button', { name, exact: true })
const field = (root, name) => root.locator('[name="' + name + '"]')
const dialog = (page) => page.getByRole('dialog')

async function exchange(page, method, path, action, status = 200) {
  const [response] = await Promise.all([
    page.waitForResponse((r) =>
      r.request().method() === method && new URL(r.url()).pathname === '/api/v1' + path,
    { timeout: path === '/backups' ? 120_000 : 30_000 }),
    action(),
  ])
  assert.equal(response.status(), status, method + ' ' + path + ' returned ' + response.status())
  return response
}

async function login(page, email, password, next, denied = false) {
  // The server renders the form before the controlled email input is hydrated.
  await exchange(page, 'GET', '/session', () => page.goto('/login?next=' + encodeURIComponent(next)))
  await page.locator('input[type=email]').fill(email)
  await field(page, 'password').fill(password)
  await exchange(page, 'POST', '/auth/login', () => button(page, 'تسجيل الدخول').click(), denied ? 401 : 200)
  if (denied) {
    await page.locator('.login-error').waitFor()
    assert.equal(new URL(page.url()).pathname, '/login')
    return
  }
  await page.waitForURL((u) => u.pathname === next)
}

async function save(page, action, method, path) {
  const response = await exchange(page, method, path, () => button(dialog(page), action).click(),
    method === 'POST' ? 201 : 200)
  await dialog(page).waitFor({ state: 'hidden' })
  return response.json()
}

async function accountFlow(admin, member, token) {
  const email = 'editor-' + token + '@example.test'
  const name = 'باحث الاختبار ' + token
  const updated = 'مراجع الاختبار ' + token
  const first = randomUUID()
  const next = randomUUID()
  const editor = dialog(admin)
  await button(admin, 'إنشاء حساب').click()
  await field(editor, 'fullName').fill(name)
  await field(editor, 'email').fill(email)
  await field(editor, 'password').fill(first)
  await editor.getByRole('combobox').click()
  await admin.getByRole('listbox').waitFor()
  assert.equal(await admin.getByRole('option').count(), 5)
  assert.equal(await admin.locator('[role=option][data-value=VISITOR]').count(), 0)
  await admin.locator('[role=option][data-value=RESEARCHER]').click()
  const user = await save(admin, 'إنشاء الحساب', 'POST', '/users')
  assert.equal(user.role, 'RESEARCHER')
  assert.equal(user.email, email)
  assert.ok(!('passwordHash' in user))
  await admin.getByRole('searchbox').fill(email)
  await button(admin, 'تعديل ' + name).waitFor()

  await login(member, email, first, '/profile')
  await field(member, 'fullName').fill(updated)
  const profile = await exchange(member, 'PATCH', '/auth/me/profile', () => button(member, 'حفظ البيانات').click())
  assert.deepEqual(profile.request().postDataJSON(), { fullName: updated })
  await member.getByText('حُفظت بياناتك الشخصية.', { exact: true }).waitFor()
  await member.reload()
  assert.equal(await field(member, 'fullName').inputValue(), updated)
  await field(member, 'currentPassword').fill(randomUUID())
  await field(member, 'newPassword').fill(next)
  await field(member, 'confirmation').fill(next)
  const change = () => button(member, 'تغيير كلمة المرور').click()
  await exchange(member, 'PATCH', '/auth/me/password', change, 400)
  await member.locator('#currentPassword-error').waitFor()
  await field(member, 'currentPassword').fill(first)
  await exchange(member, 'PATCH', '/auth/me/password', change, 204)
  await member.waitForURL((u) => u.pathname === '/login')
  await login(member, email, first, '/profile', true)
  await login(member, email, next, '/reports')
  await member.getByRole('heading', { name: 'ملخص موادي' }).waitFor()
  assert.equal(await member.getByRole('link', { name: 'المستخدمون والأدوار' }).count(), 0)

  await admin.reload()
  await admin.getByRole('searchbox').fill(email)
  await button(admin, 'تعديل ' + updated).click()
  await editor.getByRole('combobox').click()
  await admin.locator('[role=option][data-value=SCIENTIFIC_REVIEWER]').click()
  await button(editor, 'حفظ التعديلات').click()
  await editor.getByRole('alert').waitFor()
  await field(editor, 'confirmRole').check()
  const path = '/users/' + user.id
  const reviewer = await save(admin, 'حفظ التعديلات', 'PATCH', path)
  assert.equal(reviewer.role, 'SCIENTIFIC_REVIEWER')
  await admin.getByRole('row').filter({ hasText: email }).getByText('مراجع علمي', { exact: true }).waitFor()
  assert.equal((await member.request.get('/api/v1/auth/me')).status(), 401)

  await login(member, email, next, '/reports')
  await member.getByRole('heading', { name: 'ملخص قراراتي' }).waitFor()
  await member.getByRole('heading', { name: 'لا توجد قرارات في هذه القائمة' }).waitFor()
  const decisions = await exchange(member, 'GET', '/reports/my-reviews', () =>
    member.getByRole('button', { name: /^طلب تعديل/ }).click())
  assert.equal(new URL(decisions.url()).searchParams.get('decision'), 'REQUEST_REVISION')
  assert.equal((await decisions.json()).total, 0)
  await button(admin, 'تعطيل ' + updated).click()
  const disabled = await save(admin, 'تعطيل الحساب', 'PATCH', path)
  assert.equal(disabled.isActive, false)
  await button(admin, 'تفعيل ' + updated).waitFor()
  assert.equal((await member.request.get('/api/v1/auth/me')).status(), 401)
  await login(member, email, next, '/reports', true)
}

async function categoryFlow(admin, token) {
  const slug = 'verification-' + token
  const name = 'تصنيف التكامل ' + token
  const updated = 'تصنيف محدث ' + token
  await admin.goto('/categories')
  await button(admin, 'إضافة تصنيف').first().click()
  await field(dialog(admin), 'nameAr').fill(name)
  await field(dialog(admin), 'slug').fill(slug)
  const category = await save(admin, 'إضافة التصنيف', 'POST', '/categories')
  assert.equal(category.slug, slug)
  await admin.getByRole('searchbox').fill(slug)
  await button(admin, 'تعديل ' + name).click()
  await field(dialog(admin), 'nameAr').fill(updated)
  const path = '/categories/' + category.id
  const edited = await save(admin, 'حفظ التعديلات', 'PATCH', path)
  assert.equal(edited.nameAr, updated)
  await button(admin, 'تعطيل ' + updated).click()
  const disabled = await save(admin, 'تعطيل التصنيف', 'PATCH', path)
  assert.equal(disabled.isActive, false)
  await button(admin, 'تفعيل ' + updated).waitFor()
}

async function reportsFlow(admin) {
  const publication = await exchange(admin, 'GET', '/reports/publication', () => admin.goto('/reports'))
  const counts = await publication.json()
  assert.equal(counts.total, counts.approved + counts.published)
  await admin.getByText('مجموع المواد المعتمدة والمنشورة').waitFor()
  for (const [name, path] of [
    ['التصنيفات', 'categories'],
    ['العشرة الأكثر استخدامًا', 'top-categories'],
    ['عبارات البحث', 'search-terms'],
    ['نشاط المستخدمين', 'activity'],
  ]) {
    const response = await exchange(admin, 'GET', '/reports/' + path, () => button(admin, name).click())
    const result = await response.json()
    assert.ok(Array.isArray(result.items ?? result))
    if (path === 'top-categories') assert.ok(result.length <= 10)
  }
  await admin.getByRole('table', { name: 'نشاط الفريق' }).waitFor()
}

async function backupsFlow(admin) {
  await admin.goto('/settings')
  await admin.getByRole('searchbox').fill('تغيير حالة الحساب')
  await admin.getByRole('row').filter({ hasText: 'تغيير حالة الحساب' }).first().waitFor()
  await button(admin, 'النسخ الاحتياطية').click()
  await button(admin, 'إنشاء نسخة احتياطية').click()
  const manifest = await save(admin, 'حفظ على الخادم', 'POST', '/backups')
  assert.ok(manifest.databaseBytes > 0)
  await admin.getByText(manifest.id, { exact: true }).waitFor()
  await button(admin, 'سجل التدقيق').click()
  await admin.getByRole('searchbox').fill('إنشاء نسخة احتياطية')
  await admin.getByRole('row').filter({ hasText: 'إنشاء نسخة احتياطية' }).first().waitFor()
}

// Run only inside the disposable stage-three environment. Independent browser
// contexts ensure the new account cannot inherit administrator cookies.
export async function adminFlows({ browser, origin, password }) {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname))
  const contexts = []
  const errors = []
  async function open() {
    const context = await browser.newContext({ baseURL: origin, locale: 'ar', reducedMotion: 'reduce' })
    contexts.push(context)
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.name))
    return page
  }
  try {
    const admin = await open()
    const member = await open()
    const token = randomUUID().slice(0, 8)
    await login(admin, 'admin@example.test', password, '/users')
    await accountFlow(admin, member, token)
    await categoryFlow(admin, token)
    await reportsFlow(admin)
    await backupsFlow(admin)
    assert.deepEqual(errors, [])
  } finally {
    await Promise.all(contexts.map((context) => context.close()))
  }
}
