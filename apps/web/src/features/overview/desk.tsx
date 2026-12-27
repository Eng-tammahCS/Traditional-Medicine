'use client'

import Link from 'next/link'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { ListBullets, type Icon } from '@phosphor-icons/react'
import { Empty, Pagination, StatusBadge } from '@/components/ui'
import { date, useLibrary } from '@/lib/store'
import type { Item, Status } from '@/lib/types'
import { number, statusOrder } from './summary'
import s from './overview.module.css'

export function Switches<K extends string>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string
  options: readonly (readonly [K, string, Icon])[]
  selected: K
  onSelect: (key: K) => void
}) {
  return (
    <div role="group" aria-label={label} className={s.switches}>
      {options.map(([key, title, Symbol]) => (
        <button type="button" key={key} aria-pressed={selected === key} onClick={() => onSelect(key)}>
          <Symbol size={18} weight={selected === key ? 'fill' : 'regular'} aria-hidden />
          <span>{title}</span>
        </button>
      ))}
    </div>
  )
}

export function Paged<T>({
  rows,
  size = 8,
  pagination,
  children,
}: {
  rows: T[]
  size?: number
  pagination?: ComponentProps<typeof Pagination>
  children: (page: T[], start: number) => ReactNode
}) {
  const [page, setPage] = useState(1)
  if (pagination) {
    return (
      <>
        {children(rows, (pagination.page - 1) * pagination.pageSize)}
        <Pagination {...pagination} />
      </>
    )
  }
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / size)))
  const start = (current - 1) * size
  return (
    <>
      {children(rows.slice(start, start + size), start)}
      <Pagination page={current} pageSize={size} total={rows.length} onChange={setPage} />
    </>
  )
}

export function Bar({ count, max }: { count: number; max: number }) {
  return (
    <span className={s.track} aria-hidden="true">
      <span style={{ inlineSize: (max ? (count / max) * 100 : 0) + '%' }} />
    </span>
  )
}

export function StatusSummary({
  items,
  counts,
  selected,
  onSelect,
}: {
  items: Item[]
  counts?: Partial<Record<Status, number>>
  selected?: Status
  onSelect: (status?: Status) => void
}) {
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : items.length
  function filter(status?: Status) {
    onSelect(status)
    if (window.matchMedia('(max-width: 72rem)').matches) {
      requestAnimationFrame(() => document.getElementById('material-list')?.focus())
    }
  }

  return (
    <section className="panel">
      <div className={s.heading}>
        <h2>حالات المواد</h2>
        <button type="button" className={s.inlineLink} aria-pressed={!selected} onClick={() => filter()}>
          <ListBullets size={17} aria-hidden />
          الكل ({number(total)})
        </button>
      </div>
      <div className={s.filters} role="group" aria-label="تصفية المواد حسب الحالة">
        {statusOrder.map((status) => {
          const count = counts ? counts[status] ?? 0 : items.filter((i) => i.status === status).length
          return (
            <button
              type="button"
              key={status}
              aria-pressed={status === selected}
              onClick={() => filter(selected === status ? undefined : status)}
            >
              <StatusBadge status={status} />
              <Bar count={count} max={total} />
              <strong>{number(count)}</strong>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function ItemLedger({
  items,
  empty,
  title,
  children,
}: {
  items: Item[]
  empty: ReactNode
  title: string
  children?: ReactNode
}) {
  const { data } = useLibrary()
  return (
    <section className="panel">
      <div className={s.heading}>
        <h2 id="material-list" tabIndex={-1} aria-live="polite">
          {title} <span>({number(items.length)})</span>
        </h2>
        {children}
      </div>
      {items.length === 0 ? (
        <Empty title="لا توجد مواد في هذه القائمة">{empty}</Empty>
      ) : (
        <Paged rows={items} size={6}>
          {(rows) => (
            <ul className={s.ledger}>
              {rows.map((item) => (
                <li key={item.id}>
                  <Link href={'/items/' + item.id} className={s.row}>
                    <div>
                      <strong>{item.title || 'مسودة بلا عنوان'}</strong>
                      <div className={s.byline}>
                        {data.categories.find((c) => c.id === item.primaryCategoryId)?.nameAr ?? 'دون تصنيف'}
                        <time dateTime={item.updatedAt}>آخر تعديل {date(item.updatedAt)}</time>
                      </div>
                    </div>
                    <StatusBadge status={item.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Paged>
      )}
    </section>
  )
}
