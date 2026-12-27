'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowSquareOut, Books, DownloadSimple, LockSimple, Notepad } from '@phosphor-icons/react'
import { DocumentarySealBadge, Empty, PageHeader, Pagination, RtlIcon, StatusBadge } from '@/components/ui'
import { sizeLabel } from '@/features/management/records'
import { date, useLibrary } from '@/lib/store'
import { ITEM_STATUS_LABELS_AR, SOURCE_TYPE_LABELS_AR, type Attachment, type Item } from '@/lib/types'
import { ItemDecisions, ReviewNote } from './decisions'
import { LifecycleStepper } from './lifecycle-stepper'
import { chronological, person, validAddress, visible } from './rules'
import { ItemSafety } from './safety'
import styles from './items.module.css'

export function MissingItem() {
  return (
    <Empty title="المادة غير متاحة" description="قد يكون الرابط قديمًا، أو لا تملك صلاحية عرض هذه المادة.">
      <Link href="/items" className="btn btn-secondary">
        <Books size={18} aria-hidden />
        العودة إلى المواد
      </Link>
    </Empty>
  )
}

export function FileLinks({ files }: { files: Attachment[] }) {
  return files.map((file) => (
    <a key={file.id} className={styles.file} href={file.url} download={file.originalName}>
      <DownloadSimple aria-hidden size={18} />
      <bdi>{file.originalName}</bdi>
      <small className="muted">{sizeLabel(file.sizeBytes)}</small>
    </a>
  ))
}

function History({ item }: { item: Item }) {
  const { data } = useLibrary()
  const [page, setPage] = useState(1)
  const revisions = chronological(item)
  const pageSize = 6
  return (
    <section className={styles.block}>
      <h2>سجل التعديلات والقرارات</h2>
      <ol className={styles.history}>
        {revisions.slice((page - 1) * pageSize, page * pageSize).map((entry) => (
          <li key={entry.id}>
            <div className={styles.row}>
              <strong>
                {entry.fromStatus === entry.toStatus ? 'تحديث' : ITEM_STATUS_LABELS_AR[entry.toStatus]}
              </strong>
              <time dateTime={entry.createdAt}>{date(entry.createdAt)}</time>
            </div>
            <span>{entry.actorName ?? person(data, entry.actorId)}</span>
            <p className={styles.note}>{entry.note}</p>
          </li>
        ))}
      </ol>
      {revisions.length > pageSize && (
        <Pagination total={revisions.length} page={page} pageSize={pageSize} onChange={setPage} />
      )}
    </section>
  )
}

export function ItemDetails({ itemId }: { itemId: string }) {
  const { data, user } = useLibrary()
  const item = data.items.find((entry) => entry.id === itemId && visible(entry, user))
  if (!item) return <MissingItem />
  const category = [item.primaryCategoryId, item.subcategoryId]
    .map((key) => data.categories.find((c) => c.id === key)?.nameAr)
    .filter(Boolean)
    .join(' / ')
  const sources = data.sources.filter((source) => item.sourceIds.includes(source.id))
  const published = item.status === 'PUBLISHED'
  const version = item.version ?? item.revisions[0]?.id
  return (
    <div className="stack">
      <PageHeader
        title={item.title}
        description={[category || 'دون تصنيف', item.region].filter(Boolean).join(' · ')}
      >
        <StatusBadge status={item.status} />
        {published && (
          <Link href={'/archive/' + item.id} className="btn btn-secondary">
            عرض في الأرشيف
            <RtlIcon icon={ArrowSquareOut} size={18} />
          </Link>
        )}
      </PageHeader>
      <div className="panel">
        <LifecycleStepper
          key={item.status}
          status={item.status}
          wasPublished={item.revisions.some((r) => r.toStatus === 'PUBLISHED')}
        />
      </div>
      <ReviewNote item={item} />
      <div className={styles.split}>
        <article className={'panel ' + styles.sheet}>
          <section className={styles.block}>
            {published && <DocumentarySealBadge />}
            <div className={styles.row}>
              <h2>الوصف المعرفي</h2>
              <span className="muted">
                {person(data, item.authorId)} · {date(item.createdAt)}
              </span>
            </div>
            <p className={styles.read}>{item.description || 'لم يضف الموثق وصف المادة بعد.'}</p>
            {!!item.keywords.length && (
              <div className={styles.keywords}>
                <strong>الكلمات المفتاحية</strong>
                {item.keywords.join('، ')}
              </div>
            )}
          </section>
          <ItemSafety item={item} key={version} />
          <section className={styles.block}>
            <h2>المصادر ({sources.length})</h2>
            {!sources.length && <p className="muted">تحتاج المادة إلى مصدر واحد على الأقل قبل المراجعة.</p>}
            <ol className={styles.sources}>
              {sources.map((source) => (
                <li key={source.id}>
                  <strong>{source.title}</strong>
                  <p className="muted">
                    {[SOURCE_TYPE_LABELS_AR[source.type], source.author, source.year]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {validAddress(source.url) && (
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className={styles.action}>
                      فتح المصدر
                      <RtlIcon icon={ArrowSquareOut} size={16} />
                    </a>
                  )}
                  <FileLinks files={source.attachments} />
                </li>
              ))}
            </ol>
          </section>
          <section className={styles.block}>
            <h2>مرفقات المادة ({item.attachments.length})</h2>
            {item.attachments.length ? (
              <FileLinks files={item.attachments} />
            ) : (
              <p className="muted">لا توجد مرفقات لهذه المادة.</p>
            )}
          </section>
        </article>
        <aside className={'panel ' + styles.sheet}>
          <ItemDecisions key={version} item={item} />
          {item.status === 'IN_REVIEW' && user.id === item.authorId && (
            <p className={styles.inline}>
              <LockSimple size={18} aria-hidden />
              التعديل متوقف أثناء المراجعة.
            </p>
          )}
          {item.status === 'APPROVED' && (
            <p className={styles.inline}>
              <Notepad size={18} aria-hidden />
              الاعتماد داخلي. لم تُنشر هذه المادة بعد.
            </p>
          )}
          <History item={item} key={item.id + version} />
        </aside>
      </div>
    </div>
  )
}
