'use client'
import { useState, useRef, useEffect, useTransition, type FormEvent } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowCounterClockwise, ArrowsClockwise, BookOpenText, Books, CalendarBlank, CaretDown,
  FadersHorizontal, FolderSimple, FunnelSimple, FunnelSimpleX, Hash, MapPin,
  Plus, SortAscending, TreeStructure, X,
} from '@phosphor-icons/react'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { usePreview } from '@/lib/store'
import { SOURCE_TYPE_LABELS_AR } from '@/lib/types'
import { api } from '@/lib/api'
import { LIVE } from '@/lib/mode'
import {
  ARCHIVE_SIZE, previewCards, sourceParams, type ArchiveData, type PublicSources,
} from '@/lib/public-catalogue'
import { amount, blank, published, publicResults, type Filters } from '@/lib/catalogue'
import { ArchiveSearch, CatalogueState, Records } from '@/components/catalogue'
import { Button, Dialog, Empty, Pagination } from '@/components/ui'

type FilterProps = { active: Filters; apply: (filters: Filters) => void; initial?: ArchiveData }
function FilterForm({ active, apply, initial }: FilterProps) {
  const { data } = usePreview()
  const [draft, setDraft] = useState(active)
  const [error, setError] = useState('')
  const available = LIVE ? initial?.categories ?? [] : data.categories.filter((c) => c.isActive)
  const categories = available.filter((c) => !c.parentId)
  const children = available.filter((c) => c.parentId === draft.categoryId)
  const first = active.sourceType === draft.sourceType ? initial?.sources : undefined
  const additional = useInfiniteQuery({
    queryKey: ['public', 'sources', draft.sourceType, !!first],
    initialPageParam: first ? 2 : 1,
    queryFn: ({ pageParam, signal }) =>
      api<PublicSources>('/public/sources?' + sourceParams(draft.sourceType, '', pageParam), { signal }),
    getNextPageParam: (last) => last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    enabled: LIVE && !first,
    retry: false,
    gcTime: 0,
  })
  const rows = LIVE ? [] : published(data.items)
  const sources = LIVE
    ? [...(first?.items ?? []), ...(additional.data?.pages.flatMap((page) => page.items) ?? [])]
    : data.sources.filter(
        (s) =>
          rows.some((item) => item.sourceIds.includes(s.id)) &&
          (!draft.sourceType || draft.sourceType === s.type),
      )
  const selected = first?.selected
  if (selected && !sources.some((s) => s.id === selected.id)) sources.unshift(selected)
  const more = additional.data ? additional.hasNextPage : first && first.total > first.pageSize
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
        <Select icon={FolderSimple} aria-label="التصنيف الرئيسي" {...field('categoryId')}>
          <option value="">جميع التصنيفات</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameAr}
            </option>
          ))}
        </Select>
      </label>
      {children.length > 0 && (
        <label>
          التصنيف الفرعي
          <Select icon={TreeStructure} aria-label="التصنيف الفرعي" {...field('subcategoryId')}>
            <option value="">جميع الفروع</option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameAr}
              </option>
            ))}
          </Select>
        </label>
      )}
      <label>
        الكلمة المفتاحية
        <FieldIcon icon={Hash}>
          <input maxLength={100} {...field('keyword')} placeholder="مثل الورد" />
        </FieldIcon>
      </label>
      <label>
        نوع المصدر
        <Select icon={Books} aria-label="نوع المصدر" {...field('sourceType')}>
          <option value="">جميع الأنواع</option>
          {Object.entries(SOURCE_TYPE_LABELS_AR).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <label>
        المصدر
        <Select
          icon={BookOpenText}
          aria-label="المصدر"
          {...field('sourceId')}
          disabled={LIVE && !first && additional.isPending}
        >
          <option value="">جميع المصادر</option>
          {draft.sourceId && !sources.some((s) => s.id === draft.sourceId) && (
            <option value={draft.sourceId} disabled>مصدر غير متاح</option>
          )}
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </Select>
      </label>
      {LIVE && additional.isError && (
        <div role="alert">
          تعذّر تحميل المصادر.
          <Button type="button" variant="ghost" onClick={() => void additional.fetchNextPage()}>
            <ArrowsClockwise size={18} aria-hidden />
            إعادة المحاولة
          </Button>
        </div>
      )}
      {LIVE && !additional.isError && (more || additional.isFetching) && (
        <Button type="button" variant="ghost" pending={additional.isFetching}
          onClick={() => void additional.fetchNextPage()}>
          {!additional.isFetching && <Plus size={18} aria-hidden />}
          {additional.isFetching ? 'جارٍ تحميل المصادر…' : 'تحميل المزيد من المصادر'}
        </Button>
      )}
      <label>
        المنطقة أو السياق
        <FieldIcon icon={MapPin}>
          <input maxLength={200} {...field('region')} placeholder="مثل بلاد الشام" />
        </FieldIcon>
      </label>
      <details open={!!(active.from || active.to)}>
        <summary className="disclosure">
          <CalendarBlank size={19} aria-hidden /> فترة التوثيق <CaretDown size={17} aria-hidden />
        </summary>
        <label>
          من تاريخ
          <FieldIcon icon={CalendarBlank}>
            <input type="date" {...field('from')} />
          </FieldIcon>
        </label>
        <label>
          إلى تاريخ
          <FieldIcon icon={CalendarBlank}>
            <input type="date" {...field('to')} />
          </FieldIcon>
        </label>
      </details>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit">
        <FunnelSimple size={18} aria-hidden />
        تطبيق التصفية
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => apply({ ...blank, q: active.q, sort: active.sort })}
      >
        <FunnelSimpleX size={18} aria-hidden />
        مسح المرشحات
      </Button>
    </form>
  )
}
export default function ArchiveView({ initial }: { initial?: ArchiveData }) {
  const search = useSearchParams(),
    router = useRouter()
  const { data, ready, logSearch } = usePreview()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const query = search.toString()
  const active = { ...blank }
  for (const field of Object.keys(blank) as (keyof Filters)[])
    active[field] = search.get(field) || blank[field]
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
    if (LIVE || !ready) return
    const value = (active.q + ' ' + active.keyword).trim()
    if (value && value !== recorded.current) logSearch(value)
    recorded.current = value
  }, [ready, active.q, active.keyword, logSearch])
  const preview = LIVE ? [] : publicResults(data, active)
  const total = initial?.results.total ?? preview.length
  const pageSize = ARCHIVE_SIZE
  const page = initial?.results.page ?? Math.max(
    1,
    Math.min(Math.ceil(total / pageSize), Math.floor(Number(search.get('page'))) || 1),
  )
  const rows = LIVE ? initial?.results.items ?? [] :
    previewCards(data, preview.slice((page - 1) * pageSize, page * pageSize))
  const chips = (Object.keys(blank) as (keyof Filters)[]).filter((k) => k !== 'sort' && !!active[k])
  function change(filters: Filters, nextPage = 1) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(filters))
      if (value && value !== blank[key as keyof Filters]) params.set(key, value)
    if (nextPage > 1) params.set('page', String(nextPage))
    setOpen(false)
    startTransition(() => router.push('/archive' + (params.size ? '?' + params.toString() : '')))
  }
  function chip(k: keyof Filters) {
    const term = active[k]
    if (k === 'categoryId' || k === 'subcategoryId')
      return (LIVE ? initial?.categories.find((c) => c.id === term) :
        data.categories.find((c) => c.id === term && c.isActive))?.nameAr || 'تصنيف غير متاح'
    if (LIVE && k === 'sourceId') return initial?.sources.selected?.title || 'مصدر غير متاح'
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
  const form = <FilterForm key={query} active={active} apply={change} initial={initial} />
  return (
    <>
      <div className="catalogue-tools">
        <ArchiveSearch key={query} initial={active.q} onSearch={(q) => change({ ...active, q })} />
        <Button className="filter-toggle" variant="secondary" onClick={() => setOpen(true)}>
          <FadersHorizontal size={19} aria-hidden />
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
          <section className="result-area" ref={results} aria-busy={pending}>
            <div className="result-head">
              <h2 aria-live="polite">{pending ? 'جارٍ البحث…' : amount(total)}</h2>
              <label>
                الترتيب
                <Select
                  icon={SortAscending}
                  aria-label="الترتيب"
                  value={active.sort}
                  onChange={(e) => change({ ...active, sort: e.target.value })}
                >
                  <option value="newest">الأحدث نشرًا</option>
                  <option value="oldest">الأقدم نشرًا</option>
                  <option value="title">العنوان أبجديًا</option>
                </Select>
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
                    <X size={15} aria-hidden />
                  </button>
                ))}
                <button onClick={() => change(blank)}>
                  <ArrowCounterClockwise size={16} aria-hidden />
                  مسح الكل
                </button>
              </div>
            )}
            {rows.length ? (
              <>
                <Records rows={rows} />
                <Pagination
                  total={total}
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
                <Button onClick={() => change(blank)}>
                  <Books size={18} aria-hidden />
                  عرض كل المواد
                </Button>
              </Empty>
            )}
          </section>
        </div>
      </CatalogueState>
    </>
  )
}
