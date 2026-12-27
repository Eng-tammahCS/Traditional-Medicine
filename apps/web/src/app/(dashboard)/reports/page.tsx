'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Books, CheckCircle, ClipboardText, Folders, ListBullets, ListChecks, MagnifyingGlass,
  NotePencil, PencilSimple, SquaresFour, UsersThree, X, XCircle,
} from '@phosphor-icons/react'
import { REVIEW_DECISION_LABELS_AR, ReviewDecision } from '@traditional-medicine/shared'
import { Empty, PageHeader } from '@/components/ui'
import { api } from '@/lib/api'
import { visible } from '@/features/items/rules'
import { ItemLedger, Paged, StatusSummary, Switches } from '@/features/overview/desk'
import { ActivityReport, CategoryReport, PublicationReport, SearchReport } from '@/features/overview/reports'
import { number, reviewHistory, type Decision } from '@/features/overview/summary'
import { usePagedReport, useReport } from '@/features/overview/use-report'
import s from '@/features/overview/overview.module.css'
import { date, useLibrary } from '@/lib/store'
import type { Status } from '@/lib/types'

const sections = [
  ['publication', 'المراجعة والنشر', Books],
  ['categories', 'التصنيفات', Folders],
  ['search', 'عبارات البحث', MagnifyingGlass],
  ['activity', 'نشاط المستخدمين', UsersThree],
] as const

export default function ReportsPage() {
  const { user } = useLibrary()
  switch (user.role) {
    case 'RESEARCHER':
      return <ResearchReport />
    case 'SCIENTIFIC_REVIEWER':
      return <ReviewReport />
    case 'SYSTEM_ADMIN':
    case 'CONTENT_MANAGER':
      return <Reports key={user.role} admin={user.role === 'SYSTEM_ADMIN'} />
    default:
      return (
        <Empty title="التقارير غير متاحة لهذا الدور">
          <Link href="/dashboard" className="btn btn-secondary">
            <SquaresFour size={18} aria-hidden />
            لوحة التحكم
          </Link>
        </Empty>
      )
  }
}

function Reports({ admin }: { admin: boolean }) {
  const [section, setSection] = useState<(typeof sections)[number][0]>('publication')
  return (
    <div className="stack">
      <PageHeader title="التقارير والإحصائيات" description="تعكس الأعداد أحدث التغييرات في سجلات الأرشيف." />
      <Switches
        label="أقسام التقارير"
        options={sections.filter(([key]) => admin || key !== 'activity')}
        selected={section}
        onSelect={setSection}
      />
      {section === 'publication' && <PublicationReport />}
      {section === 'categories' && <CategoryReport />}
      {section === 'search' && <SearchReport />}
      {admin && section === 'activity' && <ActivityReport />}
    </div>
  )
}

function ResearchReport() {
  const { user, data } = useLibrary()
  const [status, setStatus] = useState<Status>()
  const { result, feedback } = useReport('mine', (signal) =>
    api<{ status: Status; _count: number }[]>('/reports/mine', { signal }),
  )
  if (feedback) return feedback
  const counts = result && Object.fromEntries(result.map((row) => [row.status, row._count]))
  const items = data.items
    .filter((i) => i.authorId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className="stack">
      <PageHeader title="ملخص موادي" description="اختر حالة لعرض المواد التي وثّقتها في تلك المرحلة.">
        <Link className="btn" href="/items/new">
          <NotePencil size={19} aria-hidden />
          توثيق مادة
        </Link>
      </PageHeader>
      <div className={s.columns}>
        <ItemLedger
          key={status ?? 'all'}
          title="موادي"
          items={items.filter((i) => !status || i.status === status)}
          empty={
            status ? (
              <button className="btn btn-secondary" onClick={() => setStatus(undefined)}>
                <ListBullets size={18} aria-hidden />
                عرض كل موادي
              </button>
            ) : (
              <Link href="/items/new" className="btn btn-secondary">
                <NotePencil size={18} aria-hidden />
                ابدأ بتوثيق مادة
              </Link>
            )
          }
        >
          {status && (
            <button type="button" className={s.inlineLink} onClick={() => setStatus(undefined)}>
              <X size={17} aria-hidden />
              إلغاء التصفية
            </button>
          )}
        </ItemLedger>
        <StatusSummary items={items} counts={counts} selected={status} onSelect={setStatus} />
      </div>
    </div>
  )
}

type ReviewRow = {
  id: string
  itemId: string
  item: { title: string }
  createdAt: string
  decision: ReviewDecision
}

const decisionFor: Record<Decision, ReviewDecision> = {
  APPROVED: ReviewDecision.APPROVE,
  NEEDS_REVISION: ReviewDecision.REQUEST_REVISION,
  REJECTED: ReviewDecision.REJECT,
}

const decisionIcons = {
  [ReviewDecision.APPROVE]: CheckCircle,
  [ReviewDecision.REQUEST_REVISION]: PencilSimple,
  [ReviewDecision.REJECT]: XCircle,
}

function ReviewReport() {
  const { data, user } = useLibrary()
  const [selected, setSelected] = useState<'all' | ReviewDecision>('all')
  const { result, feedback } = useReport('mine', (signal) =>
    api<{ decision: ReviewDecision; _count: number }[]>('/reports/mine', { signal }),
  )
  const history = usePagedReport<ReviewRow>('my-reviews' + (selected === 'all' ? '' : '?decision=' + selected))
  if (feedback) return feedback
  const rows: ReviewRow[] = result ? [] : reviewHistory(data.items.filter((i) => visible(i, user)))
    .filter((r) => r.actorId === user.id)
    .map((r) => ({ ...r, itemId: r.item.id, decision: decisionFor[r.toStatus] }))
  const total = result?.reduce((sum, row) => sum + row._count, 0) ?? rows.length
  const count = (key: ReviewDecision) => result
    ? result.find((row) => row.decision === key)?._count ?? 0
    : rows.filter((r) => r.decision === key).length
  const choices = [
    ['all', 'الكل (' + number(total) + ')', ListChecks],
    ...Object.values(ReviewDecision).map(
      (key) => [key, REVIEW_DECISION_LABELS_AR[key] + ' (' + number(count(key)) + ')', decisionIcons[key]] as const,
    ),
  ] as const
  const filtered = history.rows ?? rows.filter((r) => selected === 'all' || r.decision === selected)
  function select(key: 'all' | ReviewDecision) {
    history.setPage(1)
    setSelected(key)
  }
  return (
    <div className="stack">
      <PageHeader title="ملخص قراراتي" description="قد تظهر المادة أكثر من مرة إذا عادت إلى المراجعة.">
        <Link className="btn" href="/review-queue">
          <ClipboardText size={19} aria-hidden />
          طابور المراجعة
        </Link>
      </PageHeader>
      <Switches label="نوع القرار" options={choices} selected={selected} onSelect={select} />
      <section className="panel">
        <div className={s.heading}>
          <h2>سجل قرارات المراجعة</h2>
        </div>
        {history.feedback ?? (filtered.length ? (
          <Paged key={selected} rows={filtered} pagination={history.pagination}>
            {(page) => (
              <ul className={s.ledger}>
                {page.map((r) => (
                  <li key={r.id}>
                    <Link className={s.row} href={'/items/' + r.itemId}>
                      <div>
                        <strong>{r.item.title}</strong>
                        <div className={s.byline}>
                          <time dateTime={r.createdAt}>{date(r.createdAt)}</time>
                        </div>
                      </div>
                      <span>{REVIEW_DECISION_LABELS_AR[r.decision]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        ) : (
          <Empty title="لا توجد قرارات في هذه القائمة">
            {total ? (
              <button className="btn btn-secondary" onClick={() => select('all')}>
                <ListChecks size={18} aria-hidden />
                عرض كل القرارات
              </button>
            ) : (
              <Link className="btn btn-secondary" href="/review-queue">
                <ClipboardText size={18} aria-hidden />
                الانتقال إلى المراجعة
              </Link>
            )}
          </Empty>
        ))}
      </section>
    </div>
  )
}
