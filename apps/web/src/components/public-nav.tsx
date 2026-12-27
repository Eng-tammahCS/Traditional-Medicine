'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Books, Folders, House, Info, ShieldCheck, UserCircle, SquaresFour } from '@phosphor-icons/react'
import { OFFICIAL_SAFETY_CHARTER_AR } from '@traditional-medicine/shared'
import { usePreview } from '@/lib/store'
import { LIVE } from '@/lib/mode'
import { Brand } from './brand'
import { ThemeToggle } from './theme'
import { NavigationDrawer } from './navigation-drawer'
import { usePinnedHeader } from './use-pinned-header'
import { Forward } from './ui'

const routes = [
  ['/', 'الرئيسية', House],
  ['/archive', 'الأرشيف المعرفي', Books],
  ['/subjects', 'التصنيفات', Folders],
  ['/about', 'عن المنصة', Info],
] as const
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
  const compact = usePinnedHeader()
  const links = (drawer = false) => routes.map(([url, label, Icon]) => (
    <Link
      key={url}
      href={url}
      aria-current={path === url || path.startsWith(url + '/') ? 'page' : undefined}
    >
      {drawer && <Icon size={23} aria-hidden />}
      {label}
      {drawer && <Forward />}
    </Link>
  ))
  return (
    <div className="public-top" data-compact={compact}>
      <SafetyCharterBar />
      <header className="public-header">
        <div className="container-page">
          <Brand />
          <nav aria-label="الأقسام الرئيسية">{links()}</nav>
          <div className="actions">
            <ThemeToggle />
            <Link className="btn btn-secondary sign-link" href={account ? '/dashboard' : '/login'}>
              {account ? <SquaresFour size={20} aria-hidden /> : <UserCircle size={21} aria-hidden />}
              {account ? 'لوحة التحكم' : 'تسجيل الدخول'}
            </Link>
            <NavigationDrawer>
              <nav className="public-mobile" aria-label="الأقسام الرئيسية">
                {links(true)}
                <Link href={account ? '/dashboard' : '/login'}>
                  {account ? <SquaresFour size={23} aria-hidden /> : <UserCircle size={23} aria-hidden />}
                  {account ? 'لوحة التحكم' : 'تسجيل الدخول'}
                  <Forward />
                </Link>
              </nav>
            </NavigationDrawer>
          </div>
        </div>
      </header>
    </div>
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
