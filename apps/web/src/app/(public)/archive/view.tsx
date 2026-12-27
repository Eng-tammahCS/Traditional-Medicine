'use client'
import { useState, useRef, useEffect, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { FadersHorizontal, X, FunnelSimple } from '@phosphor-icons/react'
import { usePreview } from '@/lib/store'
import { SOURCE_TYPE_LABELS_AR } from '@/lib/types'
import { amount, blank, published, publicResults, type Filters } from '@/lib/catalogue'
import { ArchiveSearch, CatalogueState, Records } from '@/components/catalogue'
import { Button, Dialog, Empty, Pagination } from '@/components/ui'

type FilterProps = { active: Filters; apply: (filters: Filters) => void }
function FilterForm({ active, apply }: FilterProps) {
  const { data } = usePreview()
  const rows = published(data.items)
  const [draft, setDraft] = useState(active)
  const [error, setError] = useState('')
  const categories = data.categories.filter((c) => c.isActive && !c.parentId)
  const children = data.categories.filter((c) => c.isActive && c.parentId === draft.categoryId)
  const sources = data.sources.filter(
    (s) =>
      rows.some((item) => item.sourceIds.includes(s.id)) &&
      (!draft.sourceType || draft.sourceType === s.type),
  )
  function submit(e: FormEvent) {
    e.preventDefault()
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('يجب أن يسبق تاريخ البداية تاريخ النهاية.')
      return
    }
    apply(draft)
  }
  function field(key: keyof Filters) {
    return {
      value: draft[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setError('')
        setDraft({
          ...draft,
          [key]: e.target.value,
          ...(key === 'categoryId' ? { subcategoryId: '' } : key === 'sourceType' ? { sourceId: '' } : {}),
        })
      },
    }
  }
  return (
    <form className="archive-filter" onSubmit={submit}>
      <label>
        التصنيف الرئيسي
        <select {...field('categoryId')}>
          <option value="">جميع التصنيفات</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameAr}
            </option>
          ))}
        </select>
      </label>
      {children.length > 0 && (
        <label>
          التصنيف الفرعي
          <select {...field('subcategoryId')}>
            <option value="">جميع الفروع</option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameAr}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        الكلمة المفتاحية
        <input maxLength={100} {...field('keyword')} placeholder="مثل الورد" />
      </label>
      <label>
        نوع المصدر
        <select {...field('sourceType')}>
          <option value="">جميع الأنواع</option>
          {Object.entries(SOURCE_TYPE_LABELS_AR).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        المصدر
        <select {...field('sourceId')}>
          <option value="">جميع المصادر</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        المنطقة أو السياق
        <input maxLength={200} {...field('region')} placeholder="مثل بلاد الشام" />
      </label>
      <details open={!!(active.from || active.to)}>
        <summary>فترة التوثيق</summary>
        <label>
          من تاريخ
          <input type="date" {...field('from')} />
        </label>
        <label>
          إلى تاريخ
          <input type="date" {...field('to')} />
        </label>
      </details>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit">تطبيق التصفية</Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => apply({ ...blank, q: active.q, sort: active.sort })}
      >
        مسح المرشحات
      </Button>
    </form>
  )
}
export default function ArchiveView() {
  const search = useSearchParams(),
    router = useRouter()
  const { data, ready, logSearch } = usePreview()
  const [open, setOpen] = useState(false)
  const query = search.toString()
  const active = { ...blank }
  for (const field of Object.keys(blank) as (keyof Filters)[])
    active[field] = search.get(field) ?? blank[field]
  const recorded = useRef('')
  const results = useRef<HTMLElement>(null)
  const previousPage = useRef(search.get('page'))
  useEffect(() => {
    if (previousPage.current !== search.get('page')) {
      previousPage.current = search.get('page')
      results.current?.scrollIntoView({ block: 'start' })
    }
  }, [search])
  useEffect(() => {
    if (!ready) return
    const value = (active.q + ' ' + active.keyword).trim()
    if (value && value !== recorded.current) logSearch(value)
    recorded.current = value
  }, [ready, active.q, active.keyword, logSearch])
  const rows = publicResults(data, active)
  const pageSize = 6
  const page = Math.max(
    1,
    Math.min(Math.ceil(rows.length / pageSize), Math.floor(Number(search.get('page'))) || 1),
  )
  const chips = (Object.keys(blank) as (keyof Filters)[]).filter((k) => k !== 'sort' && !!active[k])
  function change(filters: Filters, nextPage = 1) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(filters))
      if (value && value !== blank[key as keyof Filters]) params.set(key, value)
    if (nextPage > 1) params.set('page', String(nextPage))
    setOpen(false)
    router.push('/archive' + (params.size ? '?' + params.toString() : ''))
  }
  function chip(k: keyof Filters) {
    const term = active[k]
    if (k === 'categoryId' || k === 'subcategoryId')
      return data.categories.find((c) => c.id === term && c.isActive)?.nameAr || 'تصنيف غير متاح'
    if (k === 'sourceId')
      return (
        data.sources.find(
          (s) => s.id === term && published(data.items).some((i) => i.sourceIds.includes(s.id)),
        )?.title || 'مصدر غير متاح'
      )
    if (k === 'sourceType')
      return Object.entries(SOURCE_TYPE_LABELS_AR).find(([key]) => key === term)?.[1] ?? 'نوع المصدر'
    return (k === 'from' ? 'من ' : k === 'to' ? 'إلى ' : '') + term
  }
  const form = <FilterForm key={query} active={active} apply={change} />
  return (
    <>
      <div className="catalogue-tools">
        <ArchiveSearch key={query} initial={active.q} onSearch={(q) => change({ ...active, q })} />
        <Button className="filter-toggle" variant="secondary" onClick={() => setOpen(true)}>
          <FadersHorizontal size={19} />
          تصفية
        </Button>
      </div>
      <CatalogueState>
        <div className="archive-layout">
          <aside className="filter-panel">
            <h2>
              <FunnelSimple size={21} aria-hidden />
              تصفية النتائج
            </h2>
            {form}
          </aside>
          <Dialog open={open} title="تصفية النتائج" onClose={() => setOpen(false)}>
            {form}
          </Dialog>
          <section className="result-area" ref={results}>
            <div className="result-head">
              <h2 aria-live="polite">{amount(rows.length)}</h2>
              <label>
                الترتيب
                <select value={active.sort} onChange={(e) => change({ ...active, sort: e.target.value })}>
                  <option value="newest">الأحدث نشرًا</option>
                  <option value="oldest">الأقدم نشرًا</option>
                  <option value="title">العنوان أبجديًا</option>
                </select>
              </label>
            </div>
            {chips.length > 0 && (
              <div className="active-filters">
                {chips.map((key) => (
                  <button
                    key={key}
                    onClick={() =>
                      change({
                        ...active,
                        [key]: '',
                        ...(key === 'categoryId' ? { subcategoryId: '' } : {}),
                      })
                    }
                    aria-label={'إزالة ' + chip(key)}
                  >
                    {chip(key)}
                    <X size={14} />
                  </button>
                ))}
                <button onClick={() => change(blank)}>مسح الكل</button>
              </div>
            )}
            {rows.length ? (
              <>
                <Records rows={rows.slice((page - 1) * pageSize, page * pageSize)} />
                <Pagination
                  total={rows.length}
                  page={page}
                  pageSize={pageSize}
                  onChange={(p) => change(active, p)}
                />
              </>
            ) : (
              <Empty
                title="لم نعثر على مواد مطابقة"
                description="جرّب عبارة أقصر أو أزل بعض المرشحات لتوسيع البحث."
              >
                <Button onClick={() => change(blank)}>عرض كل المواد</Button>
              </Empty>
            )}
          </section>
        </div>
      </CatalogueState>
    </>
  )
}
