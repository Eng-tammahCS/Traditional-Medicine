'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  SquaresFour,
  Books,
  Notebook,
  ListChecks,
  Users,
  ChartBar,
  SignOut,
  FileArrowUp,
  SidebarSimple,
  ArrowClockwise,
  Bell,
  Warning,
  GearSix,
  Folders,
  CaretRight,
  UserCircle,
  Archive,
  type Icon,
} from '@phosphor-icons/react'
import { ROLE_LABELS_AR } from '@/lib/types'
import { usePreview } from '@/lib/store'
import { canEnter } from '@/lib/permissions'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme'
import { Empty, Failure, RtlIcon, Skeleton } from '@/components/ui'
import { NavigationDrawer } from '@/components/navigation-drawer'
import { usePinnedHeader } from '@/components/use-pinned-header'
import './dashboard.css'

const routes: [string, string, Icon][] = [
  ['/dashboard', 'نظرة عامة', SquaresFour],
  ['/items', 'المواد المعرفية', Notebook],
  ['/review-queue', 'المراجعة العلمية', ListChecks],
  ['/publishing', 'النشر والأرشفة', FileArrowUp],
  ['/sources', 'مكتبة المصادر', Books],
  ['/warnings', 'المحاذير والتنبيهات', Warning],
  ['/categories', 'التصنيفات', Folders],
  ['/users', 'المستخدمون والأدوار', Users],
  ['/reports', 'التقارير', ChartBar],
  ['/settings', 'سجل التدقيق والنسخ', GearSix],
]
export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname(),
    router = useRouter()
  const { data, live, account, ready, failed, retry, logout, refreshFailed, unreadCount } = usePreview()
  const compact = usePinnedHeader()
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    try { setCollapsed(localStorage.getItem('tm:sidebar') === 'rail') } catch { /* Keep the default width. */ }
  }, [])
  function toggleSidebar() {
    setCollapsed(!collapsed)
    try { localStorage.setItem('tm:sidebar', collapsed ? 'full' : 'rail') } catch { /* Tab only. */ }
  }
  useEffect(() => {
    if (ready && !account) router.replace('/login')
  }, [account, ready, router])
  const segments = pathname.split('/').filter(Boolean)
  const root = '/' + segments[0]
  const current =
    routes.find(([url]) => url === root)?.[1] ?? (root === '/profile' ? 'الملف الشخصي' : 'الإشعارات')
  const sub = segments[1] === 'new' ? 'توثيق مادة' : segments[2] === 'edit' ? 'تعديل المادة' : 'تفاصيل المادة'
  useEffect(() => {
    document.title = (segments.length > 1 ? sub : current) + ' | الطب الأصيل'
  }, [current, sub, segments.length])
  if (failed) return <Failure retry={retry} />
  if (!ready || !account)
    return (
      <div className="container-page">
        <Skeleton />
      </div>
    )
  const unread = unreadCount ?? data.notifications.filter((n) => n.userId === account.id && !n.readAt).length
  const toggleLabel = collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'
  function navigation() {
    return (
      <>
        <nav aria-label="إدارة المنصة" className="work-links">
          {routes
            .filter(([url]) => canEnter(url, account!.role))
            .map(([url, label, Icon]) => (
              <Link href={url} key={url} aria-label={label} data-hint={label}
                aria-current={url === root ? 'page' : undefined}>
                <Icon size={23} weight={url === root ? 'fill' : 'regular'} aria-hidden />
                <span>{label}</span>
              </Link>
            ))}
        </nav>
        <nav aria-label="روابط الحساب" className="work-links work-bottom">
          <Link href="/profile" aria-label="الملف الشخصي" data-hint="الملف الشخصي" aria-current={root === '/profile' ? 'page' : undefined}>
            <UserCircle size={23} weight={root === '/profile' ? 'fill' : 'regular'} aria-hidden />
            <span>الملف الشخصي</span>
          </Link>
          <Link href="/archive" aria-label="الأرشيف العام" data-hint="الأرشيف العام">
            <Archive size={23} aria-hidden />
            <span>الأرشيف العام</span>
          </Link>
          <button type="button" onClick={logout} aria-label="تسجيل الخروج" data-hint="تسجيل الخروج">
            <RtlIcon icon={SignOut} size={23} />
            <span>تسجيل الخروج</span>
          </button>
        </nav>
      </>
    )
  }
  return (
    <div className="work" data-collapsed={collapsed}>
      <aside className="work-side">
        <div className="work-brand">
          <Brand />
          <button className="sidebar-toggle" aria-controls="work-nav" aria-expanded={!collapsed}
            type="button" aria-label={toggleLabel} title={toggleLabel} onClick={toggleSidebar}>
            <RtlIcon icon={SidebarSimple} size={23} />
          </button>
        </div>
        <div id="work-nav" className="work-scroll">{navigation()}</div>
      </aside>
      <div className="work-view">
        <header className="work-top" data-compact={compact}>
          <NavigationDrawer admin>{navigation()}</NavigationDrawer>
          <nav className="crumbs" aria-label="مسار التنقل">
            <Link href="/dashboard"><SquaresFour size={19} weight="fill" aria-hidden />لوحة التحكم</Link>
            <RtlIcon icon={CaretRight} size={15} />
            {segments.length > 1 ? (
              <>
                <Link href={root}>{current}</Link>
                <RtlIcon icon={CaretRight} size={15} />
                <span aria-current="page">{sub}</span>
              </>
            ) : (
              <span aria-current="page">{current}</span>
            )}
          </nav>
          <div className="work-account">
            {!live && <span className="preview-flag">وضع تجريبي</span>}
            <ThemeToggle />
            <Link
              href="/notifications"
              className="icon-button work-bell"
              aria-label={'الإشعارات، ' + unread + ' غير مقروءة'}
            >
              <Bell size={22} weight={root === '/notifications' ? 'fill' : 'regular'} aria-hidden />
              {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <Link href="/profile" className="user-link">
              <span aria-hidden>{account.fullName.slice(0, 1)}</span>
              <strong className="sr-only">الملف الشخصي</strong>
              <div>
                <strong>{account.fullName}</strong>
                <small>{ROLE_LABELS_AR[account.role]}</small>
              </div>
            </Link>
          </div>
        </header>
        <main className="workspace" id="content" key={account.id + ':' + account.role}>
          {refreshFailed && (
            <div className="actions" role="status">
              تعذّر تحديث البيانات. قد تكون بعض المعلومات قديمة.
              <button className="btn btn-secondary" type="button" onClick={retry}>
                <ArrowClockwise size={19} aria-hidden /> إعادة المحاولة
              </button>
            </div>
          )}
          {canEnter(pathname, account.role) ? (
            children
          ) : (
            <Empty
              title="هذه الصفحة خارج صلاحيات حسابك"
              description="تُعرض في القائمة الصفحات المتاحة لدورك الحالي."
            >
              <Link className="btn" href="/dashboard">
                <SquaresFour size={19} aria-hidden />
                العودة إلى لوحة التحكم
              </Link>
            </Empty>
          )}
        </main>
      </div>
    </div>
  )
}
