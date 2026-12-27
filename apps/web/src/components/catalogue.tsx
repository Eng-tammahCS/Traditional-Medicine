'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { CaretRight, MagnifyingGlass, MapPin, Warning, BookOpen } from '@phosphor-icons/react'
import { INITIAL_HERITAGE_CATEGORIES } from '@traditional-medicine/shared'
import { date, usePreview } from '@/lib/store'
import { amount, published } from '@/lib/catalogue'
import { type Item } from '@/lib/types'
import { DocumentarySealBadge, Empty, Failure, Forward, RtlIcon, Skeleton } from './ui'

export function Trail({ current, archive = false }: { current: string; archive?: boolean }) {
  return (
    <nav className="crumbs public-trail" aria-label="مسار التنقل">
      <Link href="/">الرئيسية</Link>
      <RtlIcon icon={CaretRight} size={14} />
      {archive && (
        <>
          <Link href="/archive">الأرشيف المعرفي</Link>
          <RtlIcon icon={CaretRight} size={14} />
        </>
      )}
      <span aria-current="page">{current}</span>
    </nav>
  )
}
export function Plate({ index }: { index: number }) {
  const row = Math.floor(index / 3)
  return (
    <span className="plate" aria-hidden>
      <Image
        alt=""
        src="/plates.png"
        width={1254}
        height={1254}
        sizes="650px"
        loading="eager"
        style={{ insetInlineEnd: -(index % 3) * 100 + '%', insetBlockStart: -row * 100 + '%' }}
      />
    </span>
  )
}
export function ArchiveSearch({
  initial = '',
  onSearch,
}: {
  initial?: string
  onSearch?: (value: string) => void
}) {
  const router = useRouter()
  const [term, setTerm] = useState(initial)
  return (
    <form
      role="search"
      className="archive-search"
      onSubmit={(e) => {
        e.preventDefault()
        const value = term.trim()
        if (onSearch) onSearch(value)
        else router.push(value ? '/archive?q=' + encodeURIComponent(value) : '/archive')
      }}
    >
      <MagnifyingGlass size={24} aria-hidden />
      <input
        type="search"
        name="q"
        aria-label="البحث في الأرشيف"
        placeholder="ابحث عن نبات، مخطوط، أو مصطلح…"
        value={term}
        maxLength={200}
        onChange={(e) => setTerm(e.target.value)}
      />
      <button className="btn" type="submit">
        بحث
      </button>
    </form>
  )
}
export function CatalogueState({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  const { ready, failed, retry } = usePreview()
  return failed ? <Failure retry={retry} /> : !ready ? <Skeleton detail={detail} /> : children
}
export function SubjectIndex({ limit }: { limit?: number }) {
  const { data } = usePreview()
  const publicItems = published(data.items)
  const categories = data.categories.filter((c) => c.isActive && !c.parentId)
  return (
    <CatalogueState>
      {categories.length ? (
        <div className="subject-grid">
          {categories.slice(0, limit).map((category) => {
            const idx = INITIAL_HERITAGE_CATEGORIES.findIndex((entry) => entry.slug === category.slug)
            const total = publicItems.filter((x) => x.primaryCategoryId === category.id).length
            return (
              <Link className="subject" href={'/archive?categoryId=' + category.id} key={category.id}>
                <Plate index={idx < 0 ? 6 : idx} />
                <span className="subject-title">
                  <strong>{category.nameAr}</strong>
                  <small>{amount(total)}</small>
                </span>
                <RtlIcon icon={CaretRight} size={18} />
              </Link>
            )
          })}
        </div>
      ) : (
        <Empty title="لا توجد تصنيفات متاحة">
          <Link href="/archive" className="btn">
            تصفّح الأرشيف
          </Link>
        </Empty>
      )}
    </CatalogueState>
  )
}
export function RecordArt({ item }: { item: Item }) {
  const { data } = usePreview()
  const category = data.categories.find((c) => c.id === item.primaryCategoryId)
  const idx = INITIAL_HERITAGE_CATEGORIES.findIndex((c) => c.slug === category?.slug)
  return <Plate index={item.title.includes('الورد') ? 8 : idx < 0 ? 6 : idx} />
}
export function Records({ rows }: { rows: Item[] }) {
  const { data } = usePreview()
  return (
    <div className="record-list">
      {rows
        .filter((item) => item.status === 'PUBLISHED')
        .map((item) => {
          const name = data.categories.find((c) => c.id === item.primaryCategoryId)?.nameAr
          return (
            <article className="record" key={item.id}>
              <RecordArt item={item} />
              <div>
                <div className="record-meta">
                  <span>{name}</span>
                  {item.publishedAt && <time dateTime={item.publishedAt}>{date(item.publishedAt)}</time>}
                </div>
                <div className="record-heading">
                  <h2>
                    <Link href={'/archive/' + item.id}>{item.title}</Link>
                  </h2>
                  <DocumentarySealBadge />
                </div>
                <p>{item.description}</p>
                <div className="record-labels">
                  {item.region && (
                    <span>
                      <MapPin size={17} aria-hidden />
                      {item.region}
                    </span>
                  )}
                  <span>
                    <BookOpen size={17} aria-hidden />
                      {sourceCount(item.sourceIds.length)}
                  </span>
                  {(item.isIncomplete || item.warnings.length > 0) && (
                    <span className="alert-text">
                      <Warning size={17} weight="fill" aria-hidden />
                      {item.isIncomplete ? 'معلومات غير مكتملة' : 'محاذير السلامة'}
                    </span>
                  )}
                </div>
              </div>
              <Forward />
            </article>
          )
        })}
    </div>
  )
}
function sourceCount(count: number) {
  if (count === 1) return 'مصدر واحد'
  if (count === 2) return 'مصدران'
  return count.toLocaleString('ar-EG') + (count >= 3 && count <= 10 ? ' مصادر' : ' مصدرًا')
}
export function Recent() {
  const { data } = usePreview()
  const rows = published(data.items).slice(0, 3)
  return (
    <CatalogueState>
      {rows.length ? (
        <Records rows={rows} />
      ) : (
        <Empty title="لا توجد مواد منشورة حاليًا">
          <Link href="/subjects">استكشف التصنيفات</Link>
        </Empty>
      )}
    </CatalogueState>
  )
}
