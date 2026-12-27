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
  List,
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
import { Dialog, Empty, Failure, RtlIcon, Skeleton } from '@/components/ui'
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
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (ready && !account) router.replace('/login')
  }, [account, ready, router])
  useEffect(() => {
    setMenu(false)
  }, [pathname])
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
  function navigation() {
    return (
      <>
        <nav aria-label="إدارة المنصة" className="work-links">
          {routes
            .filter(([url]) => canEnter(url, account!.role))
            .map(([url, label, Icon]) => (
              <Link href={url} key={url} aria-current={url === root ? 'page' : undefined}>
                <Icon size={21} weight={url === root ? 'fill' : 'regular'} aria-hidden />
                {label}
              </Link>
            ))}
        </nav>
        <nav aria-label="روابط الحساب" className="work-links work-bottom">
          <Link href="/profile" aria-current={root === '/profile' ? 'page' : undefined}>
            <UserCircle size={21} aria-hidden />
            الملف الشخصي
          </Link>
          <Link href="/archive">
            <Archive size={21} aria-hidden />
            الأرشيف العام
          </Link>
          <button onClick={logout}>
            <RtlIcon icon={SignOut} size={21} />
            تسجيل الخروج
          </button>
        </nav>
      </>
    )
  }
  return (
    <div className="work">
      <aside className="work-side">
        <Brand />
        {navigation()}
      </aside>
      <Dialog open={menu} onClose={() => setMenu(false)} title="لوحة التحكم">
        <div
          className="work-mobile"
          onClick={(e) => {
            if ((e.target as Element).closest('a')) setMenu(false)
          }}
        >
          {navigation()}
        </div>
      </Dialog>
      <div className="work-view">
        <header className="work-top">
          <button
            className="icon-button work-menu"
            aria-label="فتح قائمة الإدارة"
            onClick={() => setMenu(true)}
          >
            <List size={24} />
          </button>
          <nav className="crumbs" aria-label="مسار التنقل">
            <Link href="/dashboard">لوحة التحكم</Link>
            <RtlIcon icon={CaretRight} size={15} />
            {segments.length > 1 ? (
              <>
                <Link href={root}>{current}</Link>
                <RtlIcon icon={CaretRight} size={15} />
                <span>{sub}</span>
              </>
            ) : (
              <span>{current}</span>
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
              <Bell size={23} />
              {unread > 0 && <span>{unread}</span>}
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
              <button className="btn btn-secondary" type="button" onClick={retry}>إعادة المحاولة</button>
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
                العودة إلى لوحة التحكم
              </Link>
            </Empty>
          )}
        </main>
      </div>
    </div>
  )
}
