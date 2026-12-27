'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowRight, Bell, Books, ChartBar, ClipboardText, ListBullets, NotePencil, ShieldCheck, UsersThree,
} from '@phosphor-icons/react'
import { PageHeader, RtlIcon } from '@/components/ui'
import { visible } from '@/features/items/rules'
import { ItemLedger, StatusSummary } from '@/features/overview/desk'
import { notificationsFor, number } from '@/features/overview/summary'
import s from '@/features/overview/overview.module.css'
import { date, useLibrary } from '@/lib/store'
import type { Status } from '@/lib/types'

const listTitles: Record<Status, string> = {
  DRAFT: 'المسودات',
  IN_REVIEW: 'مواد قيد المراجعة',
  NEEDS_REVISION: 'مواد تحتاج إلى تعديل',
  APPROVED: 'مواد معتمدة تنتظر النشر',
  PUBLISHED: 'المواد المنشورة',
  REJECTED: 'المواد المرفوضة',
  ARCHIVED: 'المواد المؤرشفة',
}

const desks = {
  SYSTEM_ADMIN: {
    description: 'تابع تحديثات الأرشيف وأدر حسابات فريق التوثيق.',
    href: '/users',
    action: 'إدارة الحسابات',
    icon: UsersThree,
  },
  CONTENT_MANAGER: {
    description: 'افحص المواد المعتمدة قبل إتاحتها في الأرشيف العام.',
    href: '/publishing',
    action: 'طابور النشر',
    icon: Books,
  },
  RESEARCHER: {
    description: 'استكمل مسوداتك وتابع ملاحظات المراجعين على موادك.',
    href: '/items/new',
    action: 'توثيق مادة',
    icon: NotePencil,
  },
  SCIENTIFIC_REVIEWER: {
    description: 'راجع الإسناد والمحتوى وسجّل قرارك على كل مادة.',
    href: '/review-queue',
    action: 'طابور المراجعة',
    icon: ClipboardText,
  },
  HEALTH_SPECIALIST: {
    description: 'افحص محاذير السلامة قبل انتهاء المراجعة العلمية.',
    href: '/warnings',
    action: 'إدارة المحاذير',
    icon: ShieldCheck,
  },
}

export default function DashboardPage() {
  const { user } = useLibrary()
  return <Dashboard key={user.id + user.role} />
}

function Dashboard() {
  const { data, user } = useLibrary()
  const { role } = user
  const { description, action, href, icon: ActionIcon } = desks[role]
  const items = data.items
    .filter((i) => visible(i, user))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const review = role === 'SCIENTIFIC_REVIEWER' || role === 'HEALTH_SPECIALIST'
  const [status, setStatus] = useState<Status | undefined>(() => {
    if (review) return 'IN_REVIEW'
    if (role === 'CONTENT_MANAGER' && items.some((i) => i.status === 'APPROVED')) return 'APPROVED'
    if (role === 'RESEARCHER' && items.some((i) => i.status === 'NEEDS_REVISION')) return 'NEEDS_REVISION'
  })
  const rows = items.filter((i) => !status || i.status === status)
  const notices = notificationsFor(data, user.id).filter((n) => !n.readAt)
  const title = status
    ? listTitles[status]
    : role === 'RESEARCHER'
      ? 'آخر تحديثات موادي'
      : 'آخر تحديثات المواد'

  return (
    <div className="stack">
      <PageHeader title="لوحة التحكم" description={description}>
        <Link href={href} className="btn">
          <ActionIcon size={19} aria-hidden />
          {action}
        </Link>
      </PageHeader>
      <div className={s.columns}>
        <ItemLedger
          key={status ?? 'all'}
          title={title}
          items={rows}
          empty={
            status && !review ? (
              <button type="button" className="btn btn-secondary" onClick={() => setStatus(undefined)}>
                <ListBullets size={18} aria-hidden />
                عرض كل المواد
              </button>
            ) : (
              <Link className="btn btn-secondary" href={role === 'RESEARCHER' ? '/items/new' : '/items'}>
                {role === 'RESEARCHER' ? <NotePencil size={18} aria-hidden /> : <Books size={18} aria-hidden />}
                {role === 'RESEARCHER' ? 'توثيق مادة جديدة' : 'تصفّح المواد'}
              </Link>
            )
          }
        >
          <Link className={s.inlineLink} href={status ? '/items?status=' + status : '/items'}>
            فتح السجل <RtlIcon icon={ArrowRight} size={17} />
          </Link>
        </ItemLedger>
        <aside className="stack">
          {!review && <StatusSummary items={items} selected={status} onSelect={setStatus} />}
          <section className="panel">
            <div className={s.heading}>
              <h2>
                إشعارات لم تُقرأ <span>({number(notices.length)})</span>
              </h2>
              <Link href="/notifications" className={s.inlineLink}>
                <Bell size={17} aria-hidden />
                عرض الكل
              </Link>
            </div>
            {notices.length ? (
              <ul className={s.ledger}>
                {notices.slice(0, 3).map((n) => (
                  <li key={n.id}>
                    <Link className={s.excerpt} href={'/notifications#' + n.id}>
                      <span>{n.message}</span>
                      <time dateTime={n.createdAt}>{date(n.createdAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">لا توجد إشعارات جديدة.</p>
            )}
          </section>
          {role === 'SCIENTIFIC_REVIEWER' && (
            <Link className="btn btn-secondary" href="/reports">
              <ChartBar size={18} aria-hidden />
              ملخص قراراتي
            </Link>
          )}
        </aside>
      </div>
    </div>
  )
}
