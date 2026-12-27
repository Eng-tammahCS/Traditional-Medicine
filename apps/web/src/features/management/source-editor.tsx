'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import {
  ArrowSquareOut, BookOpen, Books, CalendarBlank, DownloadSimple, LinkSimple, Paperclip,
  PencilSimple, UserCircle, X,
} from '@phosphor-icons/react'
import { Button, Dialog, RtlIcon, StatusBadge } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { hasText, logChange, preparing, validAddress, visible, writer } from '@/features/items/rules'
import { saveSource } from '@/lib/item-actions'
import { id, readFile, useLibrary } from '@/lib/store'
import { attachmentLimitLabel, validateAttachment } from '@/lib/attachment'
import {
  SOURCE_TYPE_LABELS_AR,
  SourceType,
  type Library,
  type Source,
  type User,
} from '@/lib/types'
import { FormActions, sizeLabel } from './records'
import styles from './management.module.css'

function linked(data: Library, sourceId: string) {
  return data.items.filter((item) => item.sourceIds.includes(sourceId))
}

export function readableSource(data: Library, user: User, source: Source) {
  // The live library is already scoped by the API, including public references
  // linked to items outside the researcher's private item list.
  if (source.canEdit !== undefined) return user.isActive
  if (user.role === 'CONTENT_MANAGER' || user.role === 'SYSTEM_ADMIN') return true
  if (user.role === 'RESEARCHER' && source.createdById === user.id) return true
  return linked(data, source.id).some((item) => visible(item, user) || item.status === 'PUBLISHED')
}

export function editableSource(data: Library, user: User, source: Source) {
  if (source.canEdit !== undefined) return writer(user) && source.canEdit
  const manager = user.role === 'CONTENT_MANAGER'
  return (
    writer(user) &&
    (manager || source.createdById === user.id) &&
    linked(data, source.id).every((item) => preparing(item) && (manager || item.authorId === user.id))
  )
}

function SourceFiles({ source }: { source: Source }) {
  if (!source.attachments.length) return null
  return (
    <section className={styles.fileList}>
      <h3>المرفقات</h3>
      {source.attachments.map((file) => (
        <a key={file.id} href={file.url} download={file.originalName}>
          <DownloadSimple size={18} aria-hidden />
          <bdi>{file.originalName}</bdi>
          <small className="muted">{sizeLabel(file.sizeBytes)}</small>
        </a>
      ))}
    </section>
  )
}

export function SourceDetails({
  source,
  close,
  edit,
}: {
  source: Source
  close: () => void
  edit: () => void
}) {
  const { data, user } = useLibrary()
  const items = linked(data, source.id).filter((item) => visible(item, user))
  return (
    <Dialog open title="بيانات المصدر" onClose={close}>
      <div className="stack">
        <div>
          <h3 className={styles.subject}>{source.title}</h3>
          <p className="muted">
            {[
              SOURCE_TYPE_LABELS_AR[source.type],
              source.author,
              source.year?.toLocaleString('ar', { useGrouping: false }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {source.url && validAddress(source.url) && (
          <a className={styles.link} href={source.url} target="_blank" rel="noreferrer">
            فتح المرجع الإلكتروني
            <RtlIcon icon={ArrowSquareOut} size={18} />
          </a>
        )}
        <SourceFiles source={source} />
        {!!items.length && (
          <section className={styles.fileList}>
            <h3>المواد المرتبطة</h3>
            {items.map((item) => (
              <Link key={item.id} href={'/items/' + item.id}>
                <span>{item.title}</span>
                <StatusBadge status={item.status} />
              </Link>
            ))}
          </section>
        )}
        {editableSource(data, user, source) ? (
          <Button onClick={edit}>
            <PencilSimple size={18} aria-hidden />
            تعديل المصدر وإدارة مرفقاته
          </Button>
        ) : (
          writer(user) && (
            <p className="muted">
              المصدر للقراءة فقط. تتطلب التعديلات صلاحية تحرير المصدر وكل مادة مرتبطة به.
            </p>
          )
        )}
      </div>
    </Dialog>
  )
}

export function SourceEditor({
  source,
  close,
  onSaved,
}: {
  source?: Source
  close: () => void
  onSaved?: (sourceId: string) => void
}) {
  const { data, user, pending, commit, live, runLive } = useLibrary()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [rights, setRights] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || reading || !writer(user)) return
    if (live && source) {
      const current = data.sources.find((s) => s.id === source.id)
      if (!current?.canEdit) return setError('لم يعد تعديل هذا المصدر مسموحًا.')
      if (current.updatedAt !== source.updatedAt) return setError('تغيّر المصدر. أعد فتحه لمراجعة النسخة الأخيرة.')
    }
    if (source && !editableSource(data, user, source)) return setError('لم يعد تعديل هذا المصدر مسموحًا.')
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    const author = String(fields.get('author')).trim()
    const yearText = String(fields.get('year'))
      .trim()
      .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    const year = yearText ? Number(yearText) : null
    const url = String(fields.get('url')).trim()
    const type = Object.values(SourceType).find((key) => key === fields.get('type'))
    if (!type || !hasText(title)) return setError('أدخل عنوان المصدر واختر نوعه.')
    if (year !== null && (!/^[0-9]{1,4}$/.test(yearText) || year < 1 || year > 9999)) {
      return setError('أدخل سنة صحيحة من رقم إلى أربعة أرقام.')
    }
    if (url && !validAddress(url))
      return setError('أدخل رابطًا كاملًا يبدأ بـ https:// أو http:// دون بيانات دخول.')
    if (file && !rights) return setError('أقرّ بحق رفع المرفق وإتاحته عند النشر.')
    const values = { title, author, type, year, url }
    const fieldsChanged = (record: Source) =>
      record.title !== title || record.author !== author || record.type !== type ||
      record.year !== year || record.url !== url
    if (source && !file && !fieldsChanged(source))
      return setError('لم تتغيّر بيانات المصدر. عدّل أحد الحقول أو أضف مرفقًا قبل الحفظ.')
    setError('')
    setReading(true)
    try {
      if (live) {
        let key = ''
        await runLive(async () => {
          try {
            if (file) await validateAttachment(file, user.maxAttachmentBytes)
            key = await saveSource(source, values, !source || fieldsChanged(source), file, (id) => { key = id })
          } catch (error) {
            if (!key) {
              if (error instanceof Error) setError(error.message)
              throw error
            }
            const message = error instanceof Error ? error.message : ''
            throw new Error('حُفظ المصدر. تعذّر تأكيد رفع المرفق، فراجع مرفقاته قبل المحاولة مجددًا. ' + message)
          }
        }, source ? 'حُفظت بيانات المصدر' : 'أُضيف المصدر إلى المكتبة')
        if (key) {
          onSaved?.(key)
          close()
        }
        return
      }
      const upload = file ? await readFile(file) : null
      const key = source?.id ?? id()
      const action = !source ? 'إضافة مصدر' : upload ? 'تعديل مصدر وإضافة مرفق' : 'تعديل مصدر'
      const saved = await commit(
        action,
        key,
        (draft) => {
          if (!source) {
            draft.sources.unshift({
              id: key,
              ...values,
              createdById: user.id,
              attachments: upload ? [upload] : [],
            })
            return
          }
          const current = draft.sources.find((s) => s.id === key)
          if (!current || !editableSource(draft, user, current)) {
            throw new Error('تغيّرت صلاحية تعديل المصدر. أعد فتح بياناته.')
          }
          if (!upload && !fieldsChanged(current))
            throw new Error('حُفظت هذه التعديلات من قبل. أعد فتح المصدر.')
          Object.assign(current, values)
          if (upload) current.attachments.push(upload)
          for (const item of linked(draft, key)) logChange(item, user, action + ' «' + title + '»')
        },
        source ? 'حُفظت بيانات المصدر' : 'أُضيف المصدر إلى المكتبة',
      )
      if (saved) {
        onSaved?.(key)
        close()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذّرت قراءة المرفق. أعد اختيار الملف.')
    } finally {
      setReading(false)
    }
  }

  return (
    <Dialog
      open
      title={source ? 'تعديل المصدر' : 'إضافة مصدر'}
      onClose={() => {
        if (!pending && !reading) close()
      }}
    >
      <form
        aria-busy={reading}
        noValidate
        onSubmit={submit}
        onChange={() => setError('')}
      >
        <fieldset
          disabled={reading || pending}
          aria-label="بيانات المصدر"
          className={'stack min-w-0 ' + styles.sourceForm}
        >
          <label>
            عنوان المصدر
            <FieldIcon icon={BookOpen}>
              <input name="title" placeholder="مثل فهرس المخطوطات العربية" maxLength={300} required defaultValue={source?.title} />
            </FieldIcon>
          </label>
          <div className={styles.pair}>
            <div className={styles.selectField}>
              <label htmlFor="source-kind">نوع المصدر</label>
              <Select icon={Books} id="source-kind" name="type" defaultValue={source?.type ?? 'BOOK'}>
                {Object.values(SourceType).map((type) => (
                  <option key={type} value={type}>
                    {SOURCE_TYPE_LABELS_AR[type]}
                  </option>
                ))}
              </Select>
            </div>
            <label>
              سنة النشر أو التوثيق
              <FieldIcon icon={CalendarBlank}>
                <input
                  name="year"
                  dir="ltr"
                  placeholder="١٩٨٤"
                  inputMode="numeric"
                  maxLength={4}
                  defaultValue={source?.year ?? ''}
                />
              </FieldIcon>
            </label>
          </div>
          <label>
            المؤلف
            <FieldIcon icon={UserCircle}>
              <input name="author" placeholder="اسم المؤلف أو الجهة" maxLength={200} defaultValue={source?.author} />
            </FieldIcon>
          </label>
          <label>
            الرابط الإلكتروني
            <FieldIcon icon={LinkSimple}>
              <input
                type="url" name="url" dir="ltr" placeholder="https://example.org/book"
                maxLength={2048} defaultValue={source?.url}
              />
            </FieldIcon>
          </label>
          {source && <SourceFiles source={source} />}
          <div className={styles.pickRow}>
            <label className={styles.pickFile}>
              <Paperclip size={19} aria-hidden />
              <span>{file ? <bdi>{file.name}</bdi> : 'إرفاق ملف أو صورة'}</span>
              <input
                type="file"
                aria-label="اختيار مرفق"
                accept=".png,.jpg,.jpeg,.pdf"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  setRights(false)
                  e.target.value = ''
                }}
              />
            </label>
            {file && (
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setFile(null)
                  setError('')
                }}
                aria-label="إلغاء اختيار المرفق"
              >
                <X size={18} />
              </Button>
            )}
          </div>
          {file ? (
            <label className={styles.checkbox}>
              <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} required />
              أقرّ بأن لديّ حق رفع الملف وإتاحته عند النشر.
            </label>
          ) : (
            <p className={styles.caption}>
              تُقبل ملفات PDF وصور JPEG وPNG حتى {attachmentLimitLabel(user.maxAttachmentBytes)}.
            </p>
          )}
          <FormActions
            label={source ? 'حفظ التعديلات' : 'إضافة المصدر'}
            onClose={close}
            busy={reading}
            error={error}
          />
        </fieldset>
      </form>
    </Dialog>
  )
}
