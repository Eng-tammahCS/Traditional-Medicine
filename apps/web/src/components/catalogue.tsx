'use client'
import Link, { useLinkStatus } from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowClockwise, ArrowCounterClockwise, Books, CaretRight, House, MagnifyingGlass, MapPin, Warning, BookOpen, Pause, Play } from '@phosphor-icons/react'
import { useSubjectMotion } from './use-subject-motion'
import { INITIAL_HERITAGE_CATEGORIES } from '@traditional-medicine/shared'
import { date, usePreview } from '@/lib/store'
import { amount, published } from '@/lib/catalogue'
import { LIVE } from '@/lib/mode'
import { previewCards, type PublicCard, type PublicCategory } from '@/lib/public-catalogue'
import { Button, DocumentarySealBadge, Empty, Failure, Forward, RtlIcon, Skeleton } from './ui'

export function CatalogueRefresh() {
  const router = useRouter()
  useEffect(() => {
    if (!LIVE) return
    function changed(event: StorageEvent) {
      if (event.key === 'tm:live-update') router.refresh()
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) router.refresh()
    }
    window.addEventListener('storage', changed)
    window.addEventListener('pageshow', restored)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener('pageshow', restored)
    }
  }, [router])
  return null
}

export function CatalogueError({ status }: { status?: number }) {
  const invalid = status === 400 || status === 414
  return (
    <div role="alert">
      <Empty
        title={invalid ? 'تحقّق من مرشحات البحث' : 'تعذّر تحميل الأرشيف'}
        description={invalid ? 'يتضمن الرابط قيمة بحث غير صالحة. ابدأ بمرشحات جديدة.' :
          status === 429 ? 'طلبات كثيرة خلال وقت قصير. انتظر قليلًا ثم حاول مجددًا.' :
          'تعذّر الوصول إلى المواد المنشورة. تحقّق من الاتصال ثم أعد المحاولة.'}
      >
        {invalid ? <Link className="btn" href="/archive"><ArrowCounterClockwise size={19} aria-hidden />مسح المرشحات</Link> :
          <Button onClick={() => window.location.reload()}><ArrowClockwise size={19} aria-hidden />إعادة المحاولة</Button>}
      </Empty>
    </div>
  )
}

export function Trail({ current, archive = false }: { current: string; archive?: boolean }) {
  return (
    <nav className="crumbs public-trail" aria-label="مسار التنقل">
      <Link href="/"><House size={18} aria-hidden />الرئيسية</Link>
      <RtlIcon icon={CaretRight} size={14} />
      {archive && (
        <>
          <Link href="/archive"><Books size={18} aria-hidden />الأرشيف المعرفي</Link>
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
      action="/archive"
      method="get"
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
        placeholder="نبات، مخطوط، أو مصطلح…"
        value={term}
        maxLength={200}
        onChange={(e) => setTerm(e.target.value)}
      />
      <button className="btn" type="submit">
        بحث <Forward />
      </button>
    </form>
  )
}
export function CatalogueState({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  const { ready, failed, retry } = usePreview()
  if (LIVE) return children
  return failed ? <Failure retry={retry} /> : !ready ? <Skeleton detail={detail} /> : children
}
export function SubjectIndex({ limit, entries, errorStatus }: {
  limit?: number; entries?: PublicCategory[]; errorStatus?: number
}) {
  const { data } = usePreview()
  const publicItems = LIVE ? [] : published(data.items)
  const categories = LIVE
    ? (entries ?? []).filter((c) => !c.parentId)
    : data.categories.filter((c) => c.isActive && !c.parentId).map((c) => ({
        ...c, publishedCount: publicItems.filter((item) => item.primaryCategoryId === c.id).length,
      }))
  if (limit && LIVE) categories.sort((a, b) => b.publishedCount - a.publishedCount)
  return (
    <CatalogueState>
      <SubjectGrid home={!!limit} categories={categories.slice(0, limit)} errorStatus={errorStatus} />
    </CatalogueState>
  )
}

function SubjectArrow() {
  const { pending } = useLinkStatus()
  return <RtlIcon icon={CaretRight} size={18} className={pending ? 'opening' : undefined} />
}

function SubjectGrid({ categories, home, errorStatus }: {
  categories: PublicCategory[]; home: boolean; errorStatus?: number
}) {
  const motion = useSubjectMotion(home ? categories.length : 0)
  return (
    <>
      {home && (
        <div className="section-head">
          <h2>تصفّح حسب التصنيف</h2>
          <div className="subject-controls">
            {categories.length > 1 && (
              <button
                type="button"
                className="subject-motion-toggle"
                onClick={motion.toggle}
                aria-pressed={motion.paused}
                aria-label="إيقاف حركة التصنيفات"
                title={motion.paused ? 'استئناف حركة التصنيفات' : 'إيقاف حركة التصنيفات'}
              >
                {motion.paused ? <Play size={16} weight="fill" aria-hidden /> :
                  <Pause size={16} weight="fill" aria-hidden />}
              </button>
            )}
            <Link className="inline-link" href="/subjects">كل التصنيفات <Forward /></Link>
          </div>
        </div>
      )}
      {errorStatus ? <CatalogueError status={errorStatus} /> : categories.length ? (
        <div className="subject-grid" ref={motion.grid} data-playing={motion.playing}
          style={{ '--subject-step': motion.step + 'ms' } as CSSProperties}>
          {categories.map((category, position) => {
            const idx = INITIAL_HERITAGE_CATEGORIES.findIndex((entry) => entry.slug === category.slug)
            return (
              <Link
                className="subject"
                href={'/archive?categoryId=' + category.id}
                key={category.id}
                data-spotlight={motion.spotlight === position}
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch') motion.setHovered(position)
                }}
                onPointerLeave={() => motion.setHovered(null)}
                onPointerCancel={() => motion.setHovered(null)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) motion.setFocused(position)
                }}
                onBlur={() => motion.setFocused(null)}
              >
                <Plate index={idx < 0 ? 6 : idx} />
                <span className="subject-title">
                  <strong>{category.nameAr}</strong>
                  <small>{amount(category.publishedCount)}</small>
                </span>
                <SubjectArrow />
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
    </>
  )
}
export function RecordArt({ item }: { item: Pick<PublicCard, 'primaryCategory' | 'title'> }) {
  const idx = INITIAL_HERITAGE_CATEGORIES.findIndex((c) => c.slug === item.primaryCategory?.slug)
  return <Plate index={item.title.includes('الورد') ? 8 : idx < 0 ? 6 : idx} />
}
export function Records({ rows }: { rows: PublicCard[] }) {
  return (
    <div className="record-list">
      {rows.map((item) => {
        const name = item.primaryCategory?.nameAr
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
                  <Link prefetch={false} href={'/archive/' + item.id}>{item.title}</Link>
                </h2>
                <DocumentarySealBadge />
              </div>
              <p>{item.summary}</p>
              <div className="record-labels">
                {item.region && (
                  <span>
                    <MapPin size={17} aria-hidden />
                    {item.region}
                  </span>
                )}
                <span>
                  <BookOpen size={17} aria-hidden />
                  {sourceCount(item.sourceCount)}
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
export function Recent({ entries }: { entries?: PublicCard[] }) {
  const { data } = usePreview()
  const rows = LIVE ? entries ?? [] : previewCards(data, published(data.items).slice(0, 3))
  return (
    <CatalogueState>
      {rows.length ? (
        <Records rows={rows} />
      ) : (
        <Empty title="لا توجد مواد منشورة حاليًا">
          <Link href="/subjects" className="inline-link">استكشف التصنيفات <Forward /></Link>
        </Empty>
      )}
    </CatalogueState>
  )
}
