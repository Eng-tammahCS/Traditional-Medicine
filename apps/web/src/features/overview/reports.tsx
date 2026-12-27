'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { Empty, RtlIcon, StatusBadge } from '@/components/ui'
import { useLibrary } from '@/lib/store'
import { ROLE_LABELS_AR, type Status } from '@/lib/types'
import { Bar, Paged, Switches } from './desk'
import { activityRows, categoryRows, number, searchRows } from './summary'
import s from './overview.module.css'

const stages: readonly [Status, string][] = [
  ['IN_REVIEW', 'بانتظار قرار المراجع العلمي'],
  ['APPROVED', 'اجتازت المراجعة وتنتظر النشر'],
  ['PUBLISHED', 'متاحة للزوار في الأرشيف العام'],
]

export function PublicationReport() {
  const { data } = useLibrary()
  const counts = stages.map(([status, text]) => ({
    status,
    text,
    count: data.items.filter((item) => item.status === status).length,
  }))
  const total = counts.reduce((sum, row) => sum + (row.status === 'IN_REVIEW' ? 0 : row.count), 0)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>المواد حسب مرحلة المراجعة والنشر</h2>
        <Link className={s.inlineLink} href="/items">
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
  title,
  column,
  unit,
}: {
  rows: CountRow[]
  title: string
  column: string
  unit: string
}) {
  const max = rows.reduce((highest, row) => Math.max(highest, row.count), 0)
  return (
    <Paged rows={rows} size={10}>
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
  const rows = categoryRows(data, order === 'top')
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          المواد حسب التصنيف <span>({number(rows.length)})</span>
        </h2>
        <Switches
          label="ترتيب التصنيفات"
          selected={order}
          onSelect={setOrder}
          options={[
            ['all', 'الكل أبجديًا'],
            ['top', 'العشرة الأكثر استخدامًا'],
          ]}
        />
      </div>
      <p className={s.explanation}>تُحتسب المادة في تصنيفها الرئيسي وفي تصنيفها الفرعي إن وُجد.</p>
      {rows.length ? (
        <CountTable key={order} rows={rows} title="توزيع المواد" column="التصنيف" unit="عدد المواد" />
      ) : (
        <Empty title="لا توجد تصنيفات لعرضها">
          <Link href="/categories" className="btn btn-secondary">
            دليل التصنيفات
          </Link>
        </Empty>
      )}
    </section>
  )
}

export function SearchReport() {
  const { data } = useLibrary()
  const rows = searchRows(data.searches)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          أكثر عبارات البحث تكرارًا <span>({number(rows.length)})</span>
        </h2>
      </div>
      <p className={s.explanation}>تُجمع عبارات البحث العام دون تسجيل هوية الزائر.</p>
      {rows.length ? (
        <CountTable rows={rows} title="البحث في الأرشيف" column="الكلمة أو العبارة" unit="مرات البحث" />
      ) : (
        <Empty title="لم تُسجّل عبارات بحث بعد">
          <Link href="/archive" className="btn btn-secondary">
            البحث في الأرشيف
          </Link>
        </Empty>
      )}
    </section>
  )
}

export function ActivityReport() {
  const { data, user } = useLibrary()
  if (user.role !== 'SYSTEM_ADMIN') return null
  const rows = activityRows(data)
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>
          نشاط المستخدمين والمراجعين <span>({number(rows.length)})</span>
        </h2>
        <Link href="/settings" className={s.inlineLink}>
          سجل التدقيق
        </Link>
      </div>
      <p className={s.explanation}>تشمل العمليات كل أحداث سجل التدقيق، ومنها قرارات المراجعة.</p>
      {rows.length ? (
        <Paged rows={rows}>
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
          <Link href="/users">إدارة الحسابات</Link>
        </Empty>
      )}
    </section>
  )
}
