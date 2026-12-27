'use client'

import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowClockwise, CheckCircle, Envelope, Eye, EyeSlash, IdentificationBadge, LockKey,
  PauseCircle, PencilSimple, UserCircle, UserPlus,
} from '@phosphor-icons/react'
import { ACCOUNT_ROLE_CODES, isAccountRoleCode } from '@traditional-medicine/shared'
import { Button, Dialog, Empty, PageHeader, Skeleton } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { api, send } from '@/lib/api'
import { dirtyFields } from '@/features/management/dirty-fields'
import {
  ActiveFilter,
  ActiveState,
  AdminOnly,
  Confirm,
  Filters,
  FormActions,
  matches,
  Records,
} from '@/features/management/records'
import styles from '@/features/management/management.module.css'
import { identityProblem } from '@/lib/account'
import { date, id, setPassword, useLibrary } from '@/lib/store'
import { ROLE_LABELS_AR, type Role, type User } from '@/lib/types'

function roleChoices(roles: readonly Role[]) {
  return roles.map((role) => (
    <option key={role} value={role}>
      {ROLE_LABELS_AR[role]}
    </option>
  ))
}

function lastAdmin(users: User[], account: User) {
  return (
    account.isActive &&
    account.role === 'SYSTEM_ADMIN' &&
    !users.some((u) => u.id !== account.id && u.isActive && u.role === 'SYSTEM_ADMIN')
  )
}

function AccountEditor({ account, roles, close }: { account?: User; roles: readonly Role[]; close: () => void }) {
  const { user, data, pending, commit, live, runLive } = useLibrary()
  const [role, setRole] = useState<Role>(account?.role ?? (roles.includes('RESEARCHER') ? 'RESEARCHER' : roles[0]))
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lockRole = !!account && lastAdmin(data.users, account)
  const changingRole = !!account && role !== account.role

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || busy || user.role !== 'SYSTEM_ADMIN') return
    const form = new FormData(event.currentTarget)
    const fullName = String(form.get('fullName')).trim()
    const email = String(form.get('email')).trim().toLowerCase()
    const password = String(form.get('password') ?? '')
    const invalid = identityProblem(fullName, email)
    if (invalid) return setError(invalid.message)
    if (data.users.some((u) => u.id !== account?.id && u.email.toLowerCase() === email)) {
      return setError('البريد الإلكتروني مرتبط بحساب آخر.')
    }
    if (!isAccountRoleCode(role) || !roles.includes(role)) return setError('اختر دورًا متاحًا للحساب.')
    if (changingRole && lockRole) {
      return setError('يلزم بقاء مدير نظام مفعّل واحد على الأقل.')
    }
    if (
      !account &&
      (!password.trim() || Array.from(password).length < 8 || new TextEncoder().encode(password).length > 72)
    ) {
      return setError('أدخل كلمة مرور من ٨ أحرف على الأقل، وبحد أقصى ٧٢ بايت.')
    }
    if (changingRole && !form.has('confirmRole')) return setError('أكّد تغيير صلاحيات الحساب.')
    setError('')
    if (live) {
      const values = { fullName, email, role }
      const body = account ? dirtyFields(account, values) : { ...values, password }
      if (!Object.keys(body).length) return close()
      const saved = await runLive(
        () => account ? send('/users/' + account.id, 'PATCH', body) : send('/users', 'POST', body),
        account ? 'حُفظت بيانات الحساب' : 'أُنشئ الحساب وفُعّل',
      )
      if (saved) close()
      return
    }
    setBusy(true)
    try {
      const key = account?.id ?? id()
      if (!account) await setPassword(key, password)
      const operation = !account ? 'إنشاء حساب' : changingRole ? 'تغيير دور حساب' : 'تعديل حساب'
      const saved = await commit(
        operation,
        key,
        (draft) => {
          if (draft.users.some((u) => u.id !== key && u.email.toLowerCase() === email)) {
            throw new Error('البريد الإلكتروني مرتبط بحساب آخر.')
          }
          const values = { fullName, email, role }
          if (!account) {
            draft.users.unshift({ ...values, id: key, createdAt: new Date().toISOString(), isActive: true })
          } else {
            const current = draft.users.find((u) => u.id === key)
            if (!current || current.role !== account.role || current.isActive !== account.isActive ||
                current.fullName !== account.fullName || current.email !== account.email) {
              throw new Error('تغيّرت بيانات الحساب. أعد فتحه لمراجعة آخر التعديلات.')
            }
            if (role !== current.role && lastAdmin(draft.users, current)) {
              throw new Error('تعذّر تغيير الدور. تحقّق من وجود مدير نظام آخر مفعّل.')
            }
            Object.assign(current, values)
          }
        },
        account ? 'حُفظت بيانات الحساب' : 'أُنشئ الحساب وفُعّل',
        changingRole ? 'من «' + ROLE_LABELS_AR[account.role] + '» إلى «' + ROLE_LABELS_AR[role] + '»' : undefined,
      )
      if (saved) close()
    } catch {
      setError('تعذّر حفظ بيانات الحساب. تحقّق من مساحة التخزين وأعد المحاولة.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      title={account ? 'تعديل الحساب' : 'إنشاء حساب'}
      onClose={() => {
        if (!pending && !busy) close()
      }}
    >
      <form className="stack" noValidate onSubmit={save} onChange={() => setError('')}>
        <label>
          الاسم الكامل
          <FieldIcon icon={UserCircle}>
            <input
              name="fullName"
              placeholder="الاسم كما سيظهر في السجل"
              defaultValue={account?.fullName}
              autoComplete="off"
              required
              maxLength={120}
            />
          </FieldIcon>
        </label>
        <label>
          البريد الإلكتروني
          <FieldIcon icon={Envelope}>
            <input
              name="email"
              type="email"
              placeholder="name@example.org"
              defaultValue={account?.email}
              dir="ltr"
              required
              maxLength={254}
              autoComplete="off"
            />
          </FieldIcon>
        </label>
        <div className={styles.selectField}>
          <label htmlFor="account-role">الدور</label>
          <Select
            icon={IdentificationBadge}
            id="account-role"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            disabled={lockRole}
          >
            {roleChoices(roles)}
          </Select>
        </div>
        {lockRole && <p className="muted">يمكن تغيير هذا الدور بعد تفعيل حساب مدير نظام آخر.</p>}
        {changingRole && (
          <label className={styles.checkbox} key={role}>
            <input type="checkbox" name="confirmRole" required />
            أؤكّد تغيير صلاحيات {account.fullName} من «{ROLE_LABELS_AR[account.role]}» إلى «
            {ROLE_LABELS_AR[role]}».
          </label>
        )}
        {!account && (
          <div>
            <label htmlFor="initial-password">كلمة المرور الأولية</label>
            <div className={styles.password}>
              <FieldIcon icon={LockKey}>
                <input
                  id="initial-password"
                  name="password"
                  dir="ltr"
                  placeholder="٨ أحرف على الأقل"
                  autoComplete="new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  aria-describedby="password-note"
                />
              </FieldIcon>
              <Button
                variant="ghost"
                type="button"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                aria-controls="initial-password"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeSlash size={19} /> : <Eye size={19} />}
              </Button>
            </div>
            <p className={styles.caption} id="password-note">
              {live
                ? 'اختر كلمة مرور فريدة من ٨ أحرف على الأقل، وبحد أقصى ٧٢ بايت.'
                : 'استخدم كلمة مرور تجريبية من ٨ أحرف على الأقل.'}
            </p>
          </div>
        )}
        <FormActions
          label={account ? 'حفظ التعديلات' : 'إنشاء الحساب'}
          busy={busy}
          error={error}
          onClose={close}
        />
      </form>
    </Dialog>
  )
}

function Accounts() {
  const { data, user, commit, live, runLive } = useLibrary()
  const options = useQuery({
    queryKey: ['account-roles', user.id],
    queryFn: ({ signal }) => api<{ code: Role }[]>('/users/roles', { signal }),
    enabled: live,
    retry: false,
    staleTime: 60_000,
  })
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [active, setActive] = useState('')
  const [editing, setEditing] = useState<'new' | User | null>(null)
  const [changing, setChanging] = useState<User | null>(null)
  const roles = ACCOUNT_ROLE_CODES.filter((code) => !live || options.data?.some((r) => r.code === code))
  if (live && options.isPending) return <Skeleton />
  if (live && (!roles.length || options.isError)) {
    return (
      <Empty title="تعذّر تحميل أدوار الحسابات">
        <Button onClick={() => void options.refetch()} pending={options.isFetching}>
          {!options.isFetching && <ArrowClockwise size={18} aria-hidden />}
          إعادة المحاولة
        </Button>
      </Empty>
    )
  }
  const filtered = !!(query || role || active)
  const reset = () => {
    setQuery('')
    setRole('')
    setActive('')
  }
  const rows = data.users.filter(
    (u) =>
      (!role || u.role === role) &&
      (!active || (active === 'active') === u.isActive) &&
      matches(query, u.email, u.fullName),
  )

  async function toggle(account: User) {
    if (user.role !== 'SYSTEM_ADMIN') return
    if (live) {
      const saved = await runLive(
        () => send('/users/' + account.id, 'PATCH', { isActive: !account.isActive }),
        account.isActive ? 'عُطّل الحساب' : 'فُعّل الحساب',
      )
      if (saved) setChanging(null)
      return
    }
    const changed = await commit(
      account.isActive ? 'تعطيل حساب' : 'تفعيل حساب',
      account.id,
      (draft) => {
        const current = draft.users.find((u) => u.id === account.id)
        if (!current || current.role !== account.role || current.isActive !== account.isActive)
          throw new Error('تغيّرت بيانات الحساب. تحقّق من حالته وأعد المحاولة.')
        if (lastAdmin(draft.users, current))
          throw new Error('يلزم بقاء مدير نظام مفعّل واحد على الأقل.')
        current.isActive = !account.isActive
      },
      account.isActive ? 'عُطّل الحساب' : 'فُعّل الحساب',
    )
    if (changed) setChanging(null)
  }

  return (
    <div className="stack">
      <PageHeader title="حسابات المستخدمين" description="لكل مستخدم دور واحد يحدّد صلاحياته داخل المنصة.">
        <Button onClick={() => setEditing('new')}>
          <UserPlus size={19} aria-hidden />
          إنشاء حساب
        </Button>
      </PageHeader>
      <section className="panel stack" aria-label="دليل الحسابات">
        <Filters
          label="ابحث بالاسم أو البريد الإلكتروني"
          query={query}
          onQuery={setQuery}
          active={filtered}
          reset={reset}
        >
          <Select icon={IdentificationBadge} aria-label="الدور" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">كل الأدوار</option>
            {roleChoices(roles)}
          </Select>
          <ActiveFilter value={active} onChange={setActive} />
        </Filters>
        <Records
          key={JSON.stringify([query, role, active])}
          caption="حسابات المستخدمين"
          rows={rows}
          empty={<Empty title="لا توجد حسابات بعد" />}
          reset={filtered ? reset : undefined}
          columns={[
            {
              title: 'المستخدم',
              cell: (u) => (
                <>
                  <strong>{u.fullName}</strong>
                  {u.id === user.id && <span className="muted"> (أنت)</span>}
                  <p className={styles.caption}>
                    <bdi dir="ltr">{u.email}</bdi>
                  </p>
                </>
              ),
            },
            { title: 'الدور', cell: (u) => ROLE_LABELS_AR[u.role] },
            { title: 'تاريخ الإنشاء', cell: (u) => <time dateTime={u.createdAt}>{date(u.createdAt)}</time> },
            { title: 'الحالة', cell: (u) => <ActiveState active={u.isActive} /> },
            {
              title: 'الإجراءات',
              cell: (u) => (
                <div className={styles.rowActions}>
                  <Button variant="ghost" aria-label={'تعديل ' + u.fullName} onClick={() => setEditing(u)}>
                    <PencilSimple size={18} aria-hidden />
                    تعديل
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label={(u.isActive ? 'تعطيل ' : 'تفعيل ') + u.fullName}
                    disabled={lastAdmin(data.users, u)}
                    title={lastAdmin(data.users, u) ? 'يلزم بقاء مدير نظام مفعّل واحد على الأقل.' : undefined}
                    onClick={() => setChanging(u)}
                  >
                    {u.isActive ? <PauseCircle size={18} aria-hidden /> : <CheckCircle size={18} aria-hidden />}
                    {u.isActive ? 'تعطيل' : 'تفعيل'}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </section>
      {editing && (
        <AccountEditor
          account={editing === 'new' ? undefined : editing}
          roles={roles}
          close={() => setEditing(null)}
        />
      )}
      {changing && (
        <Confirm
          title={changing.isActive ? 'تعطيل الحساب' : 'تفعيل الحساب'}
          description={
            changing.isActive
              ? 'سيفقد «' +
                changing.fullName +
                '» إمكانية الدخول إلى لوحة التحكم. ستبقى مساهماته وسجل إجراءاته محفوظة.'
              : 'سيتمكن «' +
                changing.fullName +
                '» من الدخول مجددًا بدور «' +
                ROLE_LABELS_AR[changing.role] +
                '».'
          }
          action={changing.isActive ? 'تعطيل الحساب' : 'تفعيل الحساب'}
          danger={changing.isActive}
          onClose={() => setChanging(null)}
          onConfirm={() => toggle(changing)}
        />
      )}
    </div>
  )
}

export default function UsersPage() {
  return (
    <AdminOnly>
      <Accounts />
    </AdminOnly>
  )
}
