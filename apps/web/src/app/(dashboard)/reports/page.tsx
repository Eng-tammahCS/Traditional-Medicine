'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Empty, PageHeader } from '@/components/ui'
import { visible } from '@/features/items/rules'
import { ItemLedger, Paged, StatusSummary, Switches } from '@/features/overview/desk'
import { ActivityReport, CategoryReport, PublicationReport, SearchReport } from '@/features/overview/reports'
import { decisionLabels, number, reviewHistory } from '@/features/overview/summary'
import s from '@/features/overview/overview.module.css'
import { date, useLibrary } from '@/lib/store'
import type { Status } from '@/lib/types'

const sections = [
  ['publication', 'المراجعة والنشر'],
  ['categories', 'التصنيفات'],
  ['search', 'عبارات البحث'],
  ['activity', 'نشاط المستخدمين'],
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
          <Link href="/dashboard">لوحة التحكم</Link>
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
  const items = data.items
    .filter((i) => i.authorId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className="stack">
      <PageHeader title="ملخص موادي" description="اختر حالة لعرض المواد التي وثّقتها في تلك المرحلة.">
        <Link className="btn" href="/items/new">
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
                عرض كل موادي
              </button>
            ) : (
              <Link href="/items/new" className="btn btn-secondary">
                ابدأ بتوثيق مادة
              </Link>
            )
          }
        >
          {status && (
            <button type="button" className={s.inlineLink} onClick={() => setStatus(undefined)}>
              إلغاء التصفية
            </button>
          )}
        </ItemLedger>
        <StatusSummary items={items} selected={status} onSelect={setStatus} />
      </div>
    </div>
  )
}

function ReviewReport() {
  const { data, user } = useLibrary()
  const rows = reviewHistory(data.items.filter((i) => visible(i, user))).filter((r) => r.actorId === user.id)
  const choices = [
    ['all', 'الكل (' + number(rows.length) + ')'],
    ...Object.entries(decisionLabels).map(
      ([key, label]) =>
        [key, label + ' (' + number(rows.filter((r) => r.toStatus === key).length) + ')'] as const,
    ),
  ] as const
  const [selected, setSelected] = useState('all')
  const filtered = rows.filter((r) => selected === 'all' || r.toStatus === selected)
  return (
    <div className="stack">
      <PageHeader title="ملخص قراراتي" description="قد تظهر المادة أكثر من مرة إذا عادت إلى المراجعة.">
        <Link className="btn" href="/review-queue">
          طابور المراجعة
        </Link>
      </PageHeader>
      <Switches label="نوع القرار" options={choices} selected={selected} onSelect={setSelected} />
      <section className="panel">
        <div className={s.heading}>
          <h2>سجل قرارات المراجعة</h2>
        </div>
        {filtered.length ? (
          <Paged key={selected} rows={filtered}>
            {(page) => (
              <ul className={s.ledger}>
                {page.map((r) => (
                  <li key={r.id}>
                    <Link className={s.row} href={'/items/' + r.item.id}>
                      <div>
                        <strong>{r.item.title}</strong>
                        <div className={s.byline}>
                          <time dateTime={r.createdAt}>{date(r.createdAt)}</time>
                        </div>
                      </div>
                      <span>{decisionLabels[r.toStatus]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        ) : (
          <Empty title="لا توجد قرارات في هذه القائمة">
            {rows.length ? (
              <button className="btn btn-secondary" onClick={() => setSelected('all')}>
                عرض كل القرارات
              </button>
            ) : (
              <Link className="btn btn-secondary" href="/review-queue">
                الانتقال إلى المراجعة
              </Link>
            )}
          </Empty>
        )}
      </section>
    </div>
  )
}
