'use client'

import { useState, type ReactNode } from 'react'
import {
  ArrowCounterClockwise, CheckCircle, FloppyDisk, MagnifyingGlass, PauseCircle, ToggleRight, X,
} from '@phosphor-icons/react'
import { Button, Dialog, Empty, Pagination } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { useLibrary } from '@/lib/store'
import { normalizeArabicText } from '@/lib/types'
import styles from './management.module.css'

export function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useLibrary()
  if (user.role !== 'SYSTEM_ADMIN') {
    return (
      <Empty title="هذه الصفحة مخصّصة لمدير النظام" description="يمكنك متابعة مهامك من قائمة لوحة التحكم." />
    )
  }
  return children
}

export function matches(query: string, ...values: string[]) {
  const term = normalizeArabicText(query)
  return !term || values.some((value) => normalizeArabicText(value).includes(term))
}

export function Filters({
  label,
  query,
  onQuery,
  children,
  active,
  reset,
}: {
  label: string
  query: string
  onQuery: (query: string) => void
  children: ReactNode
  active: boolean
  reset: () => void
}) {
  return (
    <div className={styles.filters} role="search" aria-label={label}>
      <label className={styles.search}>
        <FieldIcon icon={MagnifyingGlass}>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            aria-label={label}
            placeholder={label}
          />
        </FieldIcon>
      </label>
      {children}
      {active && (
        <Button variant="ghost" onClick={reset}>
          <X size={17} aria-hidden />
          مسح المرشحات
        </Button>
      )}
    </div>
  )
}

const pageSize = 8

export function Records<T extends { id: string }>({
  caption,
  rows,
  columns,
  empty,
  reset,
}: {
  caption: string
  rows: T[]
  columns: { title: string; cell: (row: T) => ReactNode }[]
  empty: ReactNode
  reset?: () => void
}) {
  const [requested, setPage] = useState(1)
  const page = Math.min(requested, Math.max(1, Math.ceil(rows.length / pageSize)))
  const start = (page - 1) * pageSize
  if (!rows.length) {
    return reset ? (
      <Empty title="لا توجد نتائج مطابقة" description="جرّب كلمات أخرى أو أزل بعض المرشحات.">
        <Button variant="secondary" onClick={reset}>
          <ArrowCounterClockwise size={18} aria-hidden />
          عرض الكل
        </Button>
      </Empty>
    ) : (
      empty
    )
  }
  return (
    <div className={styles.records}>
      <div className="table-wrap">
        <table aria-label={caption} className={styles.table}>
          <thead>
            <tr>
              {columns.map(({ title }) => (
                <th key={title} scope="col">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + pageSize).map((row) => (
              <tr key={row.id}>
                {columns.map(({ title, cell }) => (
                  <td key={title}>
                    <span className={styles.cellLabel} aria-hidden>
                      {title}
                    </span>
                    <div className={styles.value}>{cell(row)}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onChange={setPage} />
    </div>
  )
}

export function ActiveState({ active }: { active: boolean }) {
  return (
    <span className={active ? styles.active : styles.inactive}>
      {active ? <CheckCircle size={17} weight="fill" aria-hidden /> : <PauseCircle size={17} aria-hidden />}
      {active ? 'مفعّل' : 'معطّل'}
    </span>
  )
}

export function ActiveFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Select icon={ToggleRight} value={value} aria-label="حالة التفعيل" onChange={(e) => onChange(e.target.value)}>
      <option value="">كل الحالات</option>
      <option value="active">مفعّل</option>
      <option value="inactive">معطّل</option>
    </Select>
  )
}

export function Confirm({
  title,
  description,
  action,
  onClose,
  onConfirm,
  danger = false,
}: {
  title: string
  description: ReactNode
  action: string
  onClose: () => void
  onConfirm: () => Promise<void>
  danger?: boolean
}) {
  const { pending } = useLibrary()
  return (
    <Dialog
      open
      title={title}
      onClose={() => {
        if (!pending) onClose()
      }}
    >
      <div className="stack">
        <p>{description}</p>
        <div className="actions">
          <Button variant={danger ? 'danger' : 'primary'} pending={pending} onClick={onConfirm}>
            {!pending && (danger ? <PauseCircle size={19} aria-hidden /> : <CheckCircle size={19} aria-hidden />)}
            {action}
          </Button>
          <Button variant="secondary" disabled={pending} onClick={onClose}>
            <X size={17} aria-hidden />
            إلغاء
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

export function FormActions({
  label,
  onClose,
  error,
  busy = false,
}: {
  label: string
  onClose: () => void
  error: string
  busy?: boolean
}) {
  const { pending } = useLibrary()
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className="actions">
        <Button type="submit" pending={pending || busy}>
          {!pending && !busy && <FloppyDisk size={18} aria-hidden />}
          {label}
        </Button>
        <Button type="button" variant="secondary" disabled={pending || busy} onClick={onClose}>
          <X size={17} aria-hidden />
          إلغاء
        </Button>
      </div>
    </>
  )
}

export function sizeLabel(bytes: number) {
  const [unit, divisor] =
    bytes >= 1024 ** 2
      ? (['م.ب', 1024 ** 2] as const)
      : bytes >= 1024
        ? (['ك.ب', 1024] as const)
        : (['بايت', 1] as const)
  return (bytes / divisor).toLocaleString('ar', { maximumFractionDigits: 1 }) + ' ' + unit
}
