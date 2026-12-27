'use client'

import { useState, type FormEvent } from 'react'
import { Envelope, Eye, EyeSlash, FloppyDisk, Key, LockKey, ShieldCheck, UserCircle } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { identityProblem } from '@/lib/account'
import { ApiError, send } from '@/lib/api'
import { dirtyFields } from '@/features/management/dirty-fields'
import { Button, PageHeader } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import s from '@/features/overview/overview.module.css'
import { checkPassword, date, setPassword, useLibrary } from '@/lib/store'
import { ROLE_LABELS_AR } from '@/lib/types'

type Problem = { field: string; message: string }

export default function ProfilePage() {
  const { user, data, pending, commit, logout, live, runLive } = useLibrary()
  const [busy, setBusy] = useState<'profile' | 'password' | null>(null)
  const [problem, setProblem] = useState<Problem>()
  const [reveal, setReveal] = useState(false)
  const disabled = !!busy || pending

  function fail(field: string, message: string) {
    setProblem({ field, message })
    document.getElementById(field)?.focus()
  }

  function hint(field: string) {
    return (
      problem?.field === field && (
        <span id={field + '-error'} role="alert" className={s.error}>
          {problem.message}
        </span>
      )
    )
  }

  function attrs(field: string) {
    const invalid = problem?.field === field
    return {
      id: field,
      name: field,
      required: true,
      readOnly: disabled,
      'aria-invalid': invalid,
      'aria-describedby': invalid ? field + '-error' : field === 'newPassword' ? 'requirements' : undefined,
    }
  }

  async function profile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    setProblem(undefined)
    const fields = new FormData(event.currentTarget)
    const fullName = String(fields.get('fullName')).trim()
    const email = String(fields.get('email')).trim().toLowerCase()
    const invalid = identityProblem(fullName, email)
    if (invalid) return fail(invalid.field, invalid.message)
    const duplicate = 'هذا البريد مستخدم لحساب آخر. أدخل بريدًا مختلفًا.'
    if (data.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email))
      return fail('email', duplicate)
    if (fullName === user.fullName && email === user.email) {
      toast.info('لم يتغيّر الاسم أو البريد الإلكتروني.')
      return
    }
    setBusy('profile')
    try {
      if (live) {
        await runLive(
          () => send('/auth/me/profile', 'PATCH', dirtyFields(user, { fullName, email })),
          'حُفظت بياناتك الشخصية.',
        )
        return
      }
      await commit(
        'تعديل الملف الشخصي',
        user.id,
        (draft) => {
          if (draft.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email))
            throw Error(duplicate)
          const account = draft.users.find((u) => u.id === user.id)
          if (!account) throw Error('الحساب غير متاح. سجّل الدخول مجددًا.')
          account.fullName = fullName
          account.email = email
        },
        'حُفظت بياناتك الشخصية.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    setProblem(undefined)
    const form = event.currentTarget
    const fields = new FormData(form)
    const old = String(fields.get('currentPassword'))
    const next = String(fields.get('newPassword'))
    if (!old.trim()) return fail('currentPassword', 'أدخل كلمة المرور الحالية.')
    if (!next.trim() || Array.from(next).length < 8)
      return fail('newPassword', 'استخدم ثمانية أحرف على الأقل.')
    if (new TextEncoder().encode(next).length > 72)
      return fail('newPassword', 'كلمة المرور أطول من ٧٢ بايت. اختصرها قليلًا.')
    if (next === old) return fail('newPassword', 'اختر كلمة مرور مختلفة عن الحالية.')
    if (next !== fields.get('confirmation'))
      return fail('confirmation', 'أعد إدخال كلمة المرور الجديدة كما كتبتها أول مرة.')
    setBusy('password')
    try {
      if (live) {
        await send('/auth/me/password', 'PATCH', { currentPassword: old, newPassword: next })
        form.reset()
        try {
          localStorage.setItem('tm:session-change', crypto.randomUUID())
        } catch {
          // Browsers can block storage even though the server has revoked all sessions.
        }
        window.location.replace('/login')
        return
      }
      if (!(await checkPassword(user.id, old)))
        return fail('currentPassword', 'كلمة المرور الحالية غير صحيحة. حاول مجددًا.')
      await setPassword(user.id, next)
      form.reset()
      const logged = await commit(
        'تغيير كلمة المرور',
        user.id,
        () => {},
        'تغيّرت كلمة المرور. سجّل الدخول مجددًا.',
      )
      if (!logged) toast.warning('تغيّرت كلمة المرور، لكن تعذّر تسجيل العملية في سجل التدقيق.')
      logout()
    } catch (error) {
      if (live) {
        if (error instanceof ApiError && error.status === 400) return fail('currentPassword', error.message)
        toast.error(error instanceof ApiError ? error.message : 'تعذّر تحديث كلمة المرور. جرّب مجددًا.')
      } else {
        toast.error('تعذّر تحديث كلمة المرور. تحقق من إتاحة التخزين في المتصفح وحاول مجددًا.')
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="stack">
      <PageHeader title="الملف الشخصي" description="حدّث بيانات الدخول أو غيّر كلمة المرور." />
      <section className="panel">
        <div className={s.formSection}>
          <div>
            <h2>بيانات الحساب</h2>
            <dl className={s.identity}>
              <div>
                <dt>الدور</dt>
                <dd>{ROLE_LABELS_AR[user.role]}</dd>
              </div>
              <div>
                <dt>تاريخ الانضمام</dt>
                <dd>
                  <time dateTime={user.createdAt}>{date(user.createdAt)}</time>
                </dd>
              </div>
            </dl>
          </div>
          <form
            className="stack"
            noValidate
            aria-label="بيانات الحساب"
            onSubmit={profile}
            key={user.fullName + user.email}
          >
            <div className={s.field}>
              <label htmlFor="fullName">الاسم الكامل</label>
              <FieldIcon icon={UserCircle}>
                <input
                  {...attrs('fullName')}
                  autoComplete="name"
                  placeholder="اسمك كما سيظهر في السجل"
                  maxLength={120}
                  defaultValue={user.fullName}
                />
              </FieldIcon>
              {hint('fullName')}
            </div>
            <div className={s.field}>
              <label htmlFor="email">البريد الإلكتروني</label>
              <FieldIcon icon={Envelope}>
                <input
                  {...attrs('email')}
                  type="email"
                  dir="ltr"
                  placeholder="name@example.org"
                  autoComplete="email"
                  maxLength={254}
                  defaultValue={user.email}
                />
              </FieldIcon>
              {hint('email')}
            </div>
            <div className="actions">
              <Button type="submit" pending={busy === 'profile'} disabled={disabled}>
                <FloppyDisk size={18} aria-hidden />
                حفظ البيانات
              </Button>
            </div>
          </form>
        </div>
        <div className={s.formSection}>
          <div>
            <h2>كلمة المرور</h2>
            <p className={s.note}>تنتهي الجلسة بعد التغيير. سجّل الدخول مرة أخرى بكلمة المرور الجديدة.</p>
          </div>
          <form className="stack" noValidate aria-label="تغيير كلمة المرور" onSubmit={password}>
            {(
              [
                ['currentPassword', 'كلمة المرور الحالية', 'أدخل كلمة مرورك الحالية', LockKey],
                ['newPassword', 'كلمة المرور الجديدة', '٨ أحرف على الأقل', Key],
                ['confirmation', 'تأكيد كلمة المرور الجديدة', 'أعد كتابة الكلمة الجديدة', ShieldCheck],
              ] as const
            ).map(([field, label, placeholder, icon]) => (
              <div className={s.field} key={field}>
                <label htmlFor={field}>{label}</label>
                <FieldIcon icon={icon}>
                  <input
                    {...attrs(field)}
                    type={reveal ? 'text' : 'password'}
                    dir="ltr"
                    placeholder={placeholder}
                    autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
                  />
                </FieldIcon>
                {field === 'newPassword' && (
                  <span className={s.help} id="requirements">
                    ٨ أحرف على الأقل و٧٢ بايت بحد أقصى.
                  </span>
                )}
                {hint(field)}
              </div>
            ))}
            <div className="actions">
              <Button type="submit" pending={busy === 'password'} disabled={disabled}>
                <Key size={18} aria-hidden />
                تغيير كلمة المرور
              </Button>
              <Button type="button" variant="ghost" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>
                {reveal ? <EyeSlash size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                {reveal ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
              </Button>
            </div>
          </form>
        </div>
      </section>
    </div>
  )
}
