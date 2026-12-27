'use client'

import Link from 'next/link'
import { useState, type ComponentProps } from 'react'
import {
  ArrowRight, ChartBar, ClockCounterClockwise, Folders, ListBullets, MagnifyingGlass,
  Notebook, UsersThree,
} from '@phosphor-icons/react'
import { Empty, RtlIcon, StatusBadge, type Pagination } from '@/components/ui'
import { api } from '@/lib/api'
import { useLibrary } from '@/lib/store'
import { ROLE_LABELS_AR, type Role, type Status } from '@/lib/types'
import { Bar, Paged, Switches } from './desk'
import { activityRows, categoryRows, number, searchRows } from './summary'
import { usePagedReport, useReport } from './use-report'
import s from './overview.module.css'

const stages: readonly [Status, string][] = [
  ['IN_REVIEW', 'بانتظار قرار المراجع العلمي'],
  ['APPROVED', 'اجتازت المراجعة وتنتظر النشر'],
  ['PUBLISHED', 'متاحة للزوار في الأرشيف العام'],
]

export function PublicationReport() {
  const { data } = useLibrary()
  const { result, feedback } = useReport('publication', async (signal) => {
    const [review, published] = await Promise.all([
      api<{ inReview: number }>('/reports/in-review', { signal }),
      api<{ approved: number; published: number; total: number }>('/reports/publication', { signal }),
    ])
    const counts: Partial<Record<Status, number>> = {
      IN_REVIEW: review.inReview,
      APPROVED: published.approved,
      PUBLISHED: published.published,
    }
    return { counts, total: published.total }
  })
  if (feedback) return feedback
  const counts = stages.map(([status, text]) => ({
    status,
    text,
    count: result?.counts[status] ?? data.items.filter((item) => item.status === status).length,
  }))
  const total = result?.total ?? counts.reduce((sum, row) => sum + (row.status === 'IN_REVIEW' ? 0 : row.count), 0)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>المواد حسب مرحلة المراجعة والنشر</h2>
        <Link className={s.inlineLink} href="/items">
          <Notebook size={18} aria-hidden />
          سجل المواد ({number(data.items.length)})
        </Link>
      </div>
      <ul className={s.ledger}>
        {counts.map(({ status, text, count }) => (
          <li key={status}>
            <Link className={s.stage} href={'/items?status=' + status}>
              <StatusBadge status={status} />
              <span className="muted">{text}</span>
              <Bar count={count} max={data.items.length} />
              <strong>{number(count)}</strong>
              <RtlIcon icon={ArrowRight} size={18} />
            </Link>
          </li>
        ))}
      </ul>
      <div className={s.total}>
        <span>مجموع المواد المعتمدة والمنشورة</span>
        <strong>{number(total)}</strong>
      </div>
      <p className={s.note}>
        يمثل طول كل شريط حصة المرحلة من كل مواد الأرشيف، بما فيها المسودات والمواد المؤرشفة.
      </p>
    </section>
  )
}

type CountRow = { id: string; label: string; detail?: string; count: number }

function CountTable({
  rows,
  pagination,
  title,
  column,
  unit,
}: {
  rows: CountRow[]
  pagination?: ComponentProps<typeof Pagination>
  title: string
  column: string
  unit: string
}) {
  const max = rows.reduce((highest, row) => Math.max(highest, row.count), 0)
  return (
    <Paged rows={rows} size={10} pagination={pagination}>
      {(page, start) => (
        <div className="table-wrap">
          <table aria-label={title} className={s.counts}>
            <thead>
              <tr>
                <th scope="col" className={s.sequence}>
                  الترتيب
                </th>
                <th scope="col">{column}</th>
                <th scope="col">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {page.map((row, i) => (
                <tr key={row.id}>
                  <td className={s.sequence}>{number(start + i + 1)}</td>
                  <th scope="row">
                    <bdi>{row.label}</bdi>
                    {row.detail && <span>{row.detail}</span>}
                  </th>
                  <td>
                    <div className={s.measure}>
                      <Bar count={row.count} max={max} />
                      <strong>{number(row.count)}</strong>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Paged>
  )
}

export function CategoryReport() {
  const { data } = useLibrary()
  const [order, setOrder] = useState<'all' | 'top'>('all')
  const key = order === 'top' ? 'top-categories' : 'categories'
  const { result, feedback } = useReport(key, (signal) =>
    api<{ id: string; nameAr: string; parentId: string | null; count: number }[]>('/reports/' + key, { signal }),
  )
  const names = new Map(data.categories.map((category) => [category.id, category.nameAr]))
  const rows = result?.map(({ id, nameAr, parentId, count }) => ({
    id, label: nameAr, count, detail: parentId ? 'فرعي من ' + (names.get(parentId) ?? 'تصنيف سابق') : 'رئيسي',
  })) ?? categoryRows(data, order === 'top')
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          المواد حسب التصنيف {!feedback && <span>({number(rows.length)})</span>}
        </h2>
        <Switches
          label="ترتيب التصنيفات"
          selected={order}
          onSelect={setOrder}
          options={[
            ['all', 'الكل أبجديًا', ListBullets],
            ['top', 'العشرة الأكثر استخدامًا', ChartBar],
          ]}
        />
      </div>
      <p className={s.explanation}>تُحتسب المادة في تصنيفها الرئيسي وفي تصنيفها الفرعي إن وُجد.</p>
      {feedback ?? (rows.length ? (
        <CountTable key={order} rows={rows} title="توزيع المواد" column="التصنيف" unit="عدد المواد" />
      ) : (
        <Empty title={order === 'top' ? 'لم تُربط مواد بالتصنيفات بعد' : 'لا توجد تصنيفات لعرضها'}>
          <Link href="/categories" className="btn btn-secondary">
            <Folders size={18} aria-hidden />
            دليل التصنيفات
          </Link>
        </Empty>
      ))}
    </section>
  )
}

export function SearchReport() {
  const { data } = useLibrary()
  const report = usePagedReport<{ term: string; count: number }>('search-terms', 10)
  if (report.feedback) return report.feedback
  const rows = report.rows?.map(({ term, count }) => ({ id: term, label: term, count })) ?? searchRows(data.searches)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          أكثر عبارات البحث تكرارًا <span>({number(report.pagination?.total ?? rows.length)})</span>
        </h2>
      </div>
      <p className={s.explanation}>تُجمع عبارات البحث العام دون تسجيل هوية الزائر.</p>
      {rows.length ? (
        <CountTable rows={rows} pagination={report.pagination} title="البحث في الأرشيف" column="الكلمة أو العبارة" unit="مرات البحث" />
      ) : (
        <Empty title="لم تُسجّل عبارات بحث بعد">
          <Link href="/archive" className="btn btn-secondary">
            <MagnifyingGlass size={18} aria-hidden />
            البحث في الأرشيف
          </Link>
        </Empty>
      )}
    </section>
  )
}

type Activity = { id: string; fullName: string; role: Role; items: number; reviews: number; auditLogs: number }
type ActivityRow = { user: Pick<Activity, 'id' | 'fullName' | 'role'>; items: number; reviews: number; actions: number }

export function ActivityReport() {
  const { data, user } = useLibrary()
  const report = usePagedReport<Activity>('activity', 8, user.role === 'SYSTEM_ADMIN')
  if (user.role !== 'SYSTEM_ADMIN') return null
  if (report.feedback) return report.feedback
  const rows: ActivityRow[] = report.rows?.map((row) => ({
    user: row, items: row.items, reviews: row.reviews, actions: row.auditLogs,
  })) ?? activityRows(data)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          نشاط المستخدمين والمراجعين <span>({number(report.pagination?.total ?? rows.length)})</span>
        </h2>
        <Link href="/settings" className={s.inlineLink}>
          <ClockCounterClockwise size={18} aria-hidden />
          سجل التدقيق
        </Link>
      </div>
      <p className={s.explanation}>تشمل العمليات كل أحداث سجل التدقيق، ومنها قرارات المراجعة.</p>
      {rows.length ? (
        <Paged rows={rows} pagination={report.pagination}>
          {(page) => (
            <div className="table-wrap">
              <table aria-label="نشاط الفريق" className={s.activity}>
                <thead>
                  <tr>
                    <th scope="col">المستخدم والدور</th>
                    <th scope="col">المواد</th>
                    <th scope="col">القرارات</th>
                    <th scope="col">العمليات</th>
                  </tr>
                </thead>
                <tbody>
                  {page.map((row) => (
                    <tr key={row.user.id}>
                      <th scope="row">
                        <bdi>{row.user.fullName}</bdi>
                        <span>{ROLE_LABELS_AR[row.user.role]}</span>
                      </th>
                      <td>{number(row.items)}</td>
                      <td>{number(row.reviews)}</td>
                      <td>{number(row.actions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Paged>
      ) : (
        <Empty title="لا توجد حسابات">
          <Link href="/users" className="btn btn-secondary">
            <UsersThree size={18} aria-hidden />
            إدارة الحسابات
          </Link>
        </Empty>
      )}
    </section>
  )
}
