'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import {
  LinkSimple,
  Printer,
  FileArrowDown,
  ArrowSquareOut,
  CalendarBlank,
  MapPin,
} from '@phosphor-icons/react'
import { DOCUMENTARY_SEAL_TEXT_AR } from '@traditional-medicine/shared'
import { SOURCE_TYPE_LABELS_AR, WARNING_SEVERITY_LABELS_AR, type Attachment } from '@/lib/types'
import { usePreview, date } from '@/lib/store'
import { CatalogueState, RecordArt, Trail } from '@/components/catalogue'
import { Button, DocumentarySealBadge, Empty, RtlIcon, WarningCallout } from '@/components/ui'
import '../archive.css'

function Files({ files }: { files: Attachment[] }) {
  return files.map((f) => (
    <a className="download-link" key={f.id} download={f.originalName} href={f.url}>
      <FileArrowDown size={19} aria-hidden />
      {f.originalName}
    </a>
  ))
}
export default function RecordPage() {
  const { data, ready } = usePreview()
  const { id } = useParams<{ id: string }>()
  const [share, setShare] = useState('')
  const item = data.items.find((x) => x.id === id && x.status === 'PUBLISHED')
  const primary = data.categories.find((c) => c.id === item?.primaryCategoryId)
  const sub = data.categories.find((c) => c.id === item?.subcategoryId)
  const sources = data.sources.filter((s) => item?.sourceIds.includes(s.id))
  useEffect(() => {
    if (ready) document.title = (item?.title ?? 'المادة غير متاحة') + ' | الطب الأصيل'
  }, [item, ready])
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('نُسخ رابط المادة')
    } catch {
      setShare(window.location.href)
    }
  }
  return (
    <div className="container-page sub-page">
      <CatalogueState detail>
        {!item ? (
          <>
            <Trail current="المادة غير متاحة" archive />
            <Empty title="المادة غير متاحة" description="لم نعثر على مادة منشورة بهذا الرابط.">
              <Link href="/archive" className="btn">
                العودة إلى الأرشيف
              </Link>
            </Empty>
          </>
        ) : (
          <>
            <Trail current={item.title} archive />
            <article className="detail-layout">
              <div className="prose">
                <div className="detail-heading">
                  <div className="article-meta">
                    {primary && (
                      <Link href={'/archive?categoryId=' + primary.id}>
                        {primary.nameAr}
                        {sub ? '، ' + sub.nameAr : ''}
                      </Link>
                    )}
                    <DocumentarySealBadge />
                  </div>
                  <h1>{item.title}</h1>
                  <div className="record-labels">
                    {item.region && (
                      <span>
                        <MapPin size={19} aria-hidden />
                        {item.region}
                      </span>
                    )}
                    {item.publishedAt && (
                      <span>
                        <CalendarBlank size={19} aria-hidden />
                        نُشرت في <time dateTime={item.publishedAt}>{date(item.publishedAt)}</time>
                      </span>
                    )}
                  </div>
                </div>
                {(item.isIncomplete || item.warnings.length > 0) && (
                  <WarningCallout>
                    {item.isIncomplete && <strong>المعلومات التوثيقية غير مكتملة.</strong>}
                    {item.warnings.map((w) => (
                      <div key={w.id}>
                        <strong>{WARNING_SEVERITY_LABELS_AR[w.severity]}</strong>
                        <div>{w.text}</div>
                      </div>
                    ))}
                  </WarningCallout>
                )}
                <p>{item.description}</p>
                {item.keywords.length > 0 && (
                  <div className="keywords">
                    {item.keywords.map((word) => (
                      <Link key={word} href={'/archive?keyword=' + encodeURIComponent(word)}>
                        {word}
                      </Link>
                    ))}
                  </div>
                )}
                <section className="citations">
                  <h2>المصادر والمراجع</h2>
                  <ol>
                    {sources.map((s) => (
                      <li key={s.id}>
                        <span>{SOURCE_TYPE_LABELS_AR[s.type]}</span>
                        <strong>{s.title}</strong>
                        <div className="muted">{[s.author, s.year].filter(Boolean).join('، ')}</div>
                        {s.url && /^https?:\/\//i.test(s.url) && (
                          <a className="inline-link" target="_blank" rel="noopener noreferrer" href={s.url}>
                            عرض المصدر
                            <RtlIcon icon={ArrowSquareOut} />
                          </a>
                        )}
                        <Files files={s.attachments} />
                      </li>
                    ))}
                  </ol>
                </section>
                {item.attachments.length > 0 && (
                  <section>
                    <h2>المرفقات</h2>
                    <Files files={item.attachments} />
                  </section>
                )}
                <p className="document-note">
                  {DOCUMENTARY_SEAL_TEXT_AR} عند وجود حالة صحية، راجع مختصًا مؤهلًا.
                </p>
              </div>
              <aside className="detail-tools">
                <RecordArt item={item} />
                <div className="actions">
                  <Button variant="secondary" onClick={copy}>
                    <LinkSimple size={19} />
                    نسخ الرابط
                  </Button>
                  <Button variant="ghost" onClick={() => window.print()}>
                    <Printer size={19} />
                    طباعة
                  </Button>
                </div>
                {share && (
                  <label>
                    انسخ الرابط
                    <input dir="ltr" value={share} readOnly onFocus={(e) => e.target.select()} />
                  </label>
                )}
              </aside>
            </article>
          </>
        )}
      </CatalogueState>
    </div>
  )
}
