'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useState } from 'react'
import { List, ShieldCheck, UserCircle, SquaresFour } from '@phosphor-icons/react'
import { OFFICIAL_SAFETY_CHARTER_AR } from '@traditional-medicine/shared'
import { usePreview } from '@/lib/store'
import { LIVE } from '@/lib/mode'
import { Brand } from './brand'
import { ThemeToggle } from './theme'
import { Dialog } from './ui'

const routes = [
  ['/', 'الرئيسية'],
  ['/archive', 'الأرشيف المعرفي'],
  ['/subjects', 'التصنيفات'],
  ['/about', 'عن المنصة'],
]
export function SafetyCharterBar() {
  return (
    <aside className="charter" aria-label="ميثاق السلامة">
      <ShieldCheck weight="fill" size={19} aria-hidden />
      <span>{OFFICIAL_SAFETY_CHARTER_AR}</span>
    </aside>
  )
}
export function PublicHeader() {
  const path = usePathname()
  const { account } = usePreview()
  const [open, setOpen] = useState(false)
  const links = routes.map(([url, label]) => (
    <Link
      key={url}
      href={url}
      onClick={() => setOpen(false)}
      aria-current={path === url || path.startsWith(url + '/') ? 'page' : undefined}
    >
      {label}
    </Link>
  ))
  return (
    <>
      <SafetyCharterBar />
      <header className="public-header">
        <div className="container-page">
          <Brand />
          <nav aria-label="الأقسام الرئيسية">{links}</nav>
          <div className="actions">
            <ThemeToggle />
            <Link className="btn btn-secondary sign-link" href={account ? '/dashboard' : '/login'}>
              {account ? <SquaresFour size={20} aria-hidden /> : <UserCircle size={21} aria-hidden />}
              {account ? 'لوحة التحكم' : 'تسجيل الدخول'}
            </Link>
            <button
              className="icon-button site-menu"
              aria-label="فتح قائمة الأقسام"
              onClick={() => setOpen(true)}
            >
              <List size={25} />
            </button>
          </div>
        </div>
        <Dialog title="أقسام المنصة" open={open} onClose={() => setOpen(false)}>
          <nav className="public-mobile">{links}</nav>
        </Dialog>
      </header>
    </>
  )
}
export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="container-page">
        <div>
          <Brand />
          <p>أرشيف عربي لحفظ الموروث الطبي وتوثيق مصادره.</p>
        </div>
        <div className="foot-links">
          {routes.slice(1).map(([url, title]) => (
            <Link href={url} key={url}>
              {title}
            </Link>
          ))}
        </div>
        <div className="foot-note">
          {!LIVE && 'نسخة تجريبية ببيانات توضيحية. '}الصور والرسوم توضيحية مستوحاة من الموروث العربي.
        </div>
      </div>
    </footer>
  )
}
