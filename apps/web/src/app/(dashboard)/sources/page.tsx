'use client'

import { useState } from 'react'
import { BookOpenText, Books, Eye, Paperclip, PencilSimple, Plus } from '@phosphor-icons/react'
import { Button, Empty, PageHeader } from '@/components/ui'
import { Select } from '@/components/ui/select'
import { writer } from '@/features/items/rules'
import { Filters, matches, Records } from '@/features/management/records'
import {
  editableSource,
  readableSource,
  SourceDetails,
  SourceEditor,
} from '@/features/management/source-editor'
import styles from '@/features/management/management.module.css'
import { useLibrary } from '@/lib/store'
import { SourceType, SOURCE_TYPE_LABELS_AR, type Source } from '@/lib/types'

export default function SourcesPage() {
  const { data, user } = useLibrary()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [files, setFiles] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const details = data.sources.find((row) => row.id === selected)
  const [editing, setEditing] = useState<Source | 'new' | null>(null)
  const filtered = !!(query || type || files)
  const reset = () => {
    setQuery('')
    setType('')
    setFiles('')
  }
  const rows = data.sources.filter(
    (source) =>
      readableSource(data, user, source) &&
      (!type || source.type === type) &&
      (!files || (files === 'yes') === !!source.attachments.length) &&
      matches(query, source.title, source.author),
  )
  const add = writer(user) && (
    <Button onClick={() => setEditing('new')}>
      <Plus size={18} aria-hidden />
      إضافة مصدر
    </Button>
  )
  return (
    <div className="stack">
      <PageHeader title="مكتبة المصادر" description="المراجع المعرفية ومرفقاتها والمواد التي تستند إليها.">
        {add}
      </PageHeader>
      <section className="panel stack" aria-label="قائمة المصادر">
        <Filters
          label="ابحث بعنوان المصدر أو مؤلفه"
          query={query}
          onQuery={setQuery}
          active={filtered}
          reset={reset}
        >
          <Select icon={Books} aria-label="نوع المصدر" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">كل أنواع المصادر</option>
            {Object.values(SourceType).map((kind) => (
              <option key={kind} value={kind}>
                {SOURCE_TYPE_LABELS_AR[kind]}
              </option>
            ))}
          </Select>
          <Select icon={Paperclip} aria-label="المرفقات" value={files} onChange={(e) => setFiles(e.target.value)}>
            <option value="">كل المراجع</option>
            <option value="yes">بمرفقات</option>
            <option value="no">دون مرفقات</option>
          </Select>
        </Filters>
        <Records
          key={JSON.stringify([query, type, files])}
          caption="المصادر المتاحة"
          rows={rows}
          reset={filtered ? reset : undefined}
          empty={
            <Empty
              title="لا توجد مصادر متاحة"
              description={
                writer(user) ? 'أضف أول مرجع لربطه بمادة معرفية.' : 'ستظهر هنا مراجع المواد المتاحة لدورك.'
              }
            >
              {add}
            </Empty>
          }
          columns={[
            {
              title: 'المصدر',
              cell: (s) => (
                <>
                  <button className={styles.link} onClick={() => setSelected(s.id)}>
                    <BookOpenText size={19} aria-hidden /> {s.title}
                  </button>
                  <p className={styles.caption}>{s.author || 'المؤلف غير محدّد'}</p>
                </>
              ),
            },
            { title: 'النوع', cell: (s) => SOURCE_TYPE_LABELS_AR[s.type] },
            {
              title: 'السنة',
              cell: (s) => s.year?.toLocaleString('ar', { useGrouping: false }) ?? 'غير محدّدة',
            },
            {
              title: 'المرفقات',
              cell: (s) =>
                s.attachments.length ? (
                  <button
                    className={styles.link}
                    aria-label={'مرفقات ' + s.title}
                    onClick={() => setSelected(s.id)}
                  >
                    <Paperclip size={17} />
                    {s.attachments.length.toLocaleString('ar')}
                  </button>
                ) : (
                  <span className="muted">لا يوجد</span>
                ),
            },
            {
              title: 'الإجراءات',
              cell: (s) => (
                <div className={styles.rowActions}>
                  <Button variant="secondary" onClick={() => setSelected(s.id)} aria-label={'عرض ' + s.title}>
                    <Eye size={18} aria-hidden />
                    عرض
                  </Button>
                  {editableSource(data, user, s) && (
                    <Button variant="ghost" aria-label={'تعديل ' + s.title} onClick={() => setEditing(s)}>
                      <PencilSimple size={17} />
                      تعديل
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </section>
      {details && (
        <SourceDetails
          source={details}
          close={() => setSelected(null)}
          edit={() => {
            setEditing(details)
            setSelected(null)
          }}
        />
      )}
      {editing && (
        <SourceEditor source={editing === 'new' ? undefined : editing} close={() => setEditing(null)} />
      )}
    </div>
  )
}
