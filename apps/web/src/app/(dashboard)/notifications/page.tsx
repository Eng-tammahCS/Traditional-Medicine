'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Bell, BookOpen, Check, Checks, ClockCounterClockwise, EnvelopeSimple, SquaresFour } from '@phosphor-icons/react'
import { Button, Empty, PageHeader } from '@/components/ui'
import { visible } from '@/features/items/rules'
import { Paged, Switches } from '@/features/overview/desk'
import { notificationsFor, number } from '@/features/overview/summary'
import s from '@/features/overview/overview.module.css'
import { date, useLibrary } from '@/lib/store'
import { send } from '@/lib/api'

export default function NotificationsPage() {
  const { user, data, commit, pending, live, runLive } = useLibrary()
  const router = useRouter()
  const messages = notificationsFor(data, user.id)
  const unread = messages.filter((n) => !n.readAt)
  const [filter, setFilter] = useState<'all' | 'unread'>(unread.length ? 'unread' : 'all')
  const [busy, setBusy] = useState('')
  const rows = filter === 'all' ? messages : unread
  const accessible = new Set(data.items.filter((i) => visible(i, user)).map((i) => i.id))

  async function read(id?: string, jumpTo?: string) {
    if (busy || pending) return
    setBusy(jumpTo ? 'open-' + id : (id ?? 'all'))
    try {
      const success = id ? 'تم تحديد الإشعار كمقروء.' : 'تم تحديد جميع الإشعارات كمقروءة.'
      if (live) {
        const path = id ? '/notifications/' + id + '/read' : '/notifications/read-all'
        const saved = await runLive(() => send(path, 'PATCH'), success)
        if (saved && jumpTo) router.push('/items/' + jumpTo)
        return
      }
      const saved = await commit(
        id ? 'قراءة إشعار' : 'قراءة جميع الإشعارات',
        id ?? user.id,
        (draft) => {
          const now = new Date().toISOString()
          for (const notice of draft.notifications) {
            if (notice.userId === user.id && !notice.readAt && (!id || notice.id === id)) notice.readAt = now
          }
        },
        success,
      )
      if (saved && jumpTo) router.push('/items/' + jumpTo)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="stack">
      <PageHeader title="الإشعارات" description="تابع القرارات والملاحظات المتعلقة بموادك.">
        {!!unread.length && (
          <Button
            variant="secondary"
            disabled={pending || !!busy}
            pending={busy === 'all'}
            onClick={() => read()}
          >
            <Checks size={19} aria-hidden />
            تحديد الكل كمقروء
          </Button>
        )}
      </PageHeader>
      <Switches
        label="حالة القراءة"
        selected={filter}
        onSelect={setFilter}
        options={[
          ['all', 'الكل (' + number(messages.length) + ')', Bell],
          ['unread', 'غير المقروءة (' + number(unread.length) + ')', EnvelopeSimple],
        ]}
      />
      <section aria-label="صندوق الإشعارات" className="panel">
        {!rows.length ? (
          <Empty
            title={filter === 'all' ? 'لا توجد إشعارات بعد' : 'قرأت جميع الإشعارات'}
            description={filter === 'all' ? 'ستجد هنا إشعارًا عند تغيير حالة إحدى موادك.' : undefined}
          >
            {filter === 'all' ? (
              <Link href="/dashboard" className="btn btn-secondary">
                <SquaresFour size={18} aria-hidden />
                العودة إلى لوحة التحكم
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => setFilter('all')}>
                <ClockCounterClockwise size={18} aria-hidden />
                عرض الإشعارات السابقة
              </Button>
            )}
          </Empty>
        ) : (
          <Paged key={filter} rows={rows}>
            {(page) => (
              <ul className={s.ledger}>
                {page.map((n) => (
                  <li className={s.notice} key={n.id} id={n.id}>
                    <div>
                      <div className={s.byline}>
                        {n.readAt ? (
                          <span>مقروء</span>
                        ) : (
                          <strong>
                            <Bell size={16} weight="fill" aria-hidden />
                            جديد
                          </strong>
                        )}
                        <time dateTime={n.createdAt}>{date(n.createdAt)}</time>
                      </div>
                      <p>{n.message}</p>
                    </div>
                    <div className="actions">
                      {accessible.has(n.itemId) &&
                        (n.readAt ? (
                          <Link className="btn btn-secondary" href={'/items/' + n.itemId}>
                            <BookOpen size={18} aria-hidden />
                            فتح المادة
                          </Link>
                        ) : (
                          <Button
                            variant="secondary"
                            disabled={pending || !!busy}
                            pending={busy === 'open-' + n.id}
                            onClick={() => read(n.id, n.itemId)}
                          >
                            {busy !== 'open-' + n.id && <BookOpen size={18} aria-hidden />}
                            فتح المادة
                          </Button>
                        ))}
                      {!n.readAt && (
                        <Button
                          variant="ghost"
                          disabled={pending || !!busy}
                          pending={busy === n.id}
                          onClick={() => read(n.id)}
                        >
                          <Check size={17} aria-hidden />
                          تحديد كمقروء
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        )}
      </section>
    </div>
  )
}
