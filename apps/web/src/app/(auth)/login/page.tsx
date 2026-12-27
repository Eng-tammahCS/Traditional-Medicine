'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  Eye,
  EyeSlash,
  ArrowRight,
  ArrowLeft,
  IdentificationCard,
  UsersThree,
  PenNib,
  BookOpenText,
  ShieldCheck,
  EnvelopeSimple,
  LockKey,
  SignIn,
  type Icon,
} from '@phosphor-icons/react'
import { z } from 'zod'
import { toast } from 'sonner'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme'
import { Button, Failure, RtlIcon, Skeleton } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { demoPassword, usePreview } from '@/lib/store'
import { LIVE } from '@/lib/mode'
import { ApiError } from '@/lib/api'
import { demoAccounts } from '@/lib/permissions'
import { ROLE_LABELS_AR, type Role } from '@/lib/types'
import './login.css'

const profiles: Record<Role, [Icon, string]> = {
  RESEARCHER: [PenNib, 'توثيق المواد وإرسالها للمراجعة'],
  SCIENTIFIC_REVIEWER: [BookOpenText, 'مراجعة المواد واتخاذ القرار'],
  HEALTH_SPECIALIST: [ShieldCheck, 'إضافة المحاذير وتقييم اكتمال المعلومات'],
  CONTENT_MANAGER: [IdentificationCard, 'إدارة النشر والأرشفة والمصادر'],
  SYSTEM_ADMIN: [UsersThree, 'إدارة الحسابات والتصنيفات والتدقيق'],
}
export default function Login() {
  const { ready, failed, retry, data, login, pending } = usePreview()
  const [demo, setDemo] = useState(!LIVE)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [choice, setChoice] = useState('')
  const [moving, setMoving] = useState(false)
  useEffect(() => {
    document.title = 'تسجيل الدخول | الطب الأصيل'
    if (LIVE && new URLSearchParams(window.location.search).has('expired'))
      setError('انتهت الجلسة. سجّل الدخول مجددًا للمتابعة.')
  }, [])
  async function enter(email: string, password: string, userId = '') {
    if (pending || moving) return
    setError('')
    setChoice(userId)
    try {
      if (!z.email().safeParse(email.trim()).success || !password) {
        setError('أدخل بريدًا إلكترونيًا صحيحًا وكلمة المرور.')
        return
      }
      if (!(await login(email, password))) {
        if (userId) {
          setDemo(false)
          setEmail(email)
        }
        setError(
          userId
            ? 'تغيّرت بيانات الحساب التجريبي. أدخل كلمة المرور الجديدة.'
            : 'تحقّق من بيانات الدخول وحالة الحساب ثم حاول مجددًا.',
        )
        return
      }
      setMoving(true)
      toast.success('تم تسجيل الدخول')
      const next = new URLSearchParams(window.location.search).get('next') ?? ''
      window.location.assign(
        /^\/(?:dashboard|items|review-queue|publishing|sources|warnings|categories|users|reports|settings|notifications|profile)(?:\/[\w-]+)*$/.test(
          next,
        )
          ? next
          : '/dashboard',
      )
    } catch (err) {
      setMoving(false)
      setError(err instanceof ApiError ? err.message : 'تعذّر فتح الجلسة. أعد المحاولة.')
    }
  }
  const blocked = pending || moving
  return (
    <main id="content" className="signin">
      <header className="container-page">
        <Brand />
        <div className="actions">
          <ThemeToggle />
          <Link className="inline-link" href="/">
            <RtlIcon icon={ArrowLeft} />
            العودة للرئيسية
          </Link>
        </div>
      </header>
      <div className="signin-body">
        <h1>تسجيل الدخول</h1>
        <p className="muted">لوحة تحكّم منصة الطب الأصيل</p>
        {!LIVE && <div className="mode-switch">
          {[true, false].map((value) => (
            <button
              type="button"
              key={String(value)}
              aria-pressed={demo === value}
              onClick={() => {
                setDemo(value)
                setError('')
              }}
            >
              {value ? <UsersThree size={19} aria-hidden /> : <LockKey size={19} aria-hidden />}
              {value ? 'دخول تجريبي' : 'بريد وكلمة مرور'}
            </button>
          ))}
        </div>}
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        {failed ? (
          <Failure retry={retry} />
        ) : !ready ? (
          <Skeleton />
        ) : demo ? (
          <div>
            <p className="signin-hint">اختر دورًا لتجربة صلاحياته. تُحفظ التغييرات محليًا في هذا المتصفح.</p>
            <div className="role-list">
              {Object.entries(profiles).map(([role, [Symbol, description]]) => {
                const user = data.users.find(
                  (u) => u.role === role && u.isActive && demoAccounts.some((v) => v === u.id),
                )
                return (
                  <button
                    key={role}
                    disabled={!user || blocked}
                    onClick={() => user && enter(user.email, demoPassword, user.id)}
                  >
                    <Symbol aria-hidden size={25} />
                    <span>
                      <strong>{ROLE_LABELS_AR[role as Role]}</strong>
                      <small>{user ? description : 'لا يوجد حساب تجريبي مفعّل لهذا الدور'}</small>
                    </span>
                    {user && choice === user.id && blocked ? 'جارٍ الدخول…' : <RtlIcon icon={ArrowRight} />}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void enter(email, String(new FormData(e.currentTarget).get('password') ?? ''))
            }}
          >
            <label>
              البريد الإلكتروني
              <FieldIcon icon={EnvelopeSimple}>
                <input
                  required
                  type="email"
                  dir="ltr"
                  autoComplete="username"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </FieldIcon>
            </label>
            <div className="password-input">
              <label>
                كلمة المرور
                <FieldIcon icon={LockKey}>
                  <input
                    required
                    autoComplete="current-password"
                    type={visible ? 'text' : 'password'}
                    name="password"
                    dir="ltr"
                    placeholder="أدخل كلمة المرور"
                  />
                </FieldIcon>
              </label>
              <button
                className="icon-button"
                type="button"
                aria-pressed={visible}
                aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeSlash size={21} aria-hidden /> : <Eye size={21} aria-hidden />}
              </button>
            </div>
            <Button pending={blocked} type="submit">
              {!blocked && <RtlIcon icon={SignIn} />}
              تسجيل الدخول
            </Button>
            {!LIVE && <p className="muted">استخدم بيانات حساب المعاينة المحلي فقط. لا تُدخل بيانات حقيقية.</p>}
          </form>
        )}
      </div>
      <Image
        className="signin-art"
        src="/manuscript.png"
        loading="eager"
        alt=""
        width={1536}
        height={1024}
        sizes="(max-width: 959px) 1px, (max-width: 1370px) 40vw, 510px"
      />
    </main>
  )
}
