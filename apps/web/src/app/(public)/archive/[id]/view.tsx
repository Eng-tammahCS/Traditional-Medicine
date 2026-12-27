'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  LinkSimple,
  Printer,
  FileArrowDown,
  ArrowSquareOut,
  CalendarBlank,
  MapPin,
  Books,
  FolderSimple,
  Hash,
} from '@phosphor-icons/react'
import { DOCUMENTARY_SEAL_TEXT_AR } from '@traditional-medicine/shared'
import { SOURCE_TYPE_LABELS_AR, WARNING_SEVERITY_LABELS_AR, type Attachment } from '@/lib/types'
import { usePreview, date } from '@/lib/store'
import { API_BASE } from '@/lib/api'
import { LIVE } from '@/lib/mode'
import { previewDetail, type PublicDetail, type PublicFile } from '@/lib/public-catalogue'
import { CatalogueState, RecordArt, Trail } from '@/components/catalogue'
import { Button, DocumentarySealBadge, Empty, RtlIcon, WarningCallout } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import '../archive.css'

function Files({ files }: { files: PublicFile[] }) {
  return files.map((file, index) => {
    const preview = LIVE ? null : file as Attachment
    const type = file.mimeType.split('/').at(-1)?.toUpperCase()
    const size = Math.ceil(file.sizeBytes / 1024).toLocaleString('ar-EG')
    return (
      <a
        className="download-link"
        key={file.id}
        download={preview?.originalName ?? true}
        href={preview?.url ?? API_BASE + '/public/attachments/' + encodeURIComponent(file.id)}
      >
        <FileArrowDown size={19} aria-hidden />
        {preview?.originalName ?? `تنزيل المرفق ${(index + 1).toLocaleString('ar-EG')} (${type}، ${size} كيلوبايت)`}
      </a>
    )
  })
}

export default function RecordView({ id, record }: { id: string; record?: PublicDetail }) {
  const { data, ready } = usePreview()
  const [share, setShare] = useState('')
  const item = LIVE ? record : previewDetail(data, id)
  const primary = item?.primaryCategory
  const sub = item?.subcategory
  useEffect(() => {
    if (!LIVE && ready) document.title = (item?.title ?? 'المادة غير متاحة') + ' | الطب الأصيل'
  }, [item?.title, ready])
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
                <Books size={19} aria-hidden />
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
                      <Link href={'/archive?categoryId=' + primary.id + (sub ? '&subcategoryId=' + sub.id : '')}>
                        <FolderSimple size={19} aria-hidden />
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
                    {item.warnings.map((w, index) => (
                      <div key={index}>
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
                      <Link prefetch={false} key={word} href={'/archive?keyword=' + encodeURIComponent(word)}>
                        <Hash size={16} aria-hidden />
                        {word}
                      </Link>
                    ))}
                  </div>
                )}
                <section className="citations">
                  <h2>المصادر والمراجع</h2>
                  <ol>
                    {item.sources.map((s) => (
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
                    <LinkSimple size={19} aria-hidden />
                    نسخ الرابط
                  </Button>
                  <Button variant="ghost" onClick={() => window.print()}>
                    <Printer size={19} aria-hidden />
                    طباعة
                  </Button>
                </div>
                {share && (
                  <label>
                    انسخ الرابط
                    <FieldIcon icon={LinkSimple}>
                      <input dir="ltr" value={share} readOnly onFocus={(e) => e.target.select()} />
                    </FieldIcon>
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
