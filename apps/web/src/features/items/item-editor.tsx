'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  BookOpenText, Books, CheckCircle, Circle, FileText, FloppyDisk, FolderSimple,
  Hash, LinkBreak, MapPin, Paperclip, PaperPlaneTilt, Plus, TextT, TreeStructure, X,
} from '@phosphor-icons/react'
import { Button, Empty, PageHeader, RtlIcon, WarningCallout } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { readableSource, SourceEditor } from '@/features/management/source-editor'
import { saveItem } from '@/lib/item-actions'
import { id, readFile, useLibrary } from '@/lib/store'
import { attachmentLimitLabel, validateAttachment } from '@/lib/attachment'
import { normalizeArabicText, SOURCE_TYPE_LABELS_AR, type Item } from '@/lib/types'
import { ReasonConfirmDialog, ReviewNote } from './decisions'
import { FileLinks, MissingItem } from './item-details'
import {
  changeStatus,
  checks,
  contentChanged,
  currentItem,
  editable,
  hasText,
  logChange,
  needsEdit,
  reviewed,
  visible,
  writer,
} from './rules'
import { WarningEditor, Warnings } from './safety'
import styles from './items.module.css'

function blank(authorId: string): Item {
  return {
    id: '',
    authorId,
    title: '',
    description: '',
    region: '',
    primaryCategoryId: '',
    subcategoryId: '',
    createdAt: '',
    updatedAt: '',
    publishedAt: null,
    keywords: [],
    sourceIds: [],
    attachments: [],
    warnings: [],
    revisions: [],
    isIncomplete: false,
    status: 'DRAFT',
  }
}

export function ItemEditor({ itemId }: { itemId?: string }) {
  const { user, data } = useLibrary()
  const item = data.items.find((row) => row.id === itemId && visible(row, user))
  if (itemId && !item) return <MissingItem />
  if (!writer(user) || (item && !editable(item, user))) {
    return (
      <Empty title="التعديل غير متاح" description="تحقق من حالة المادة ودورك في مسار التوثيق.">
        <Link className="btn btn-secondary" href={item ? '/items/' + item.id : '/items'}>
          <Books size={18} aria-hidden />
          العودة إلى المواد
        </Link>
      </Empty>
    )
  }
  return <Editor key={itemId || user.id} initial={item || blank(user.id)} />
}

function Editor({ initial: opened }: { initial: Item }) {
  const { data, user, pending, commit, live, runLive } = useLibrary()
  // Retain the version seen when editing began, even if the background query refreshes.
  const [initial] = useState(opened)
  const router = useRouter()
  const [item, setItem] = useState(initial)
  const [keywords, setKeywords] = useState(initial.keywords.join('، '))
  const [dialog, setDialog] = useState<'warning' | 'source' | 'confirm'>()
  const [files, setFiles] = useState<File[]>([])
  const [rights, setRights] = useState(false)
  const [error, setError] = useState('')
  const [operation, setOperation] = useState<'save' | 'submit'>()
  const writing = !!operation
  const submitLock = useRef(false)
  const stale = live && opened.version !== initial.version
  const existing = !!item.id
  const approved = reviewed(item)
  const progress = checks(data, item)
  const primary = data.categories.filter((c) => c.isActive && !c.parentId)
  const secondary = data.categories.filter((c) => c.isActive && c.parentId === item.primaryCategoryId)
  const sources = data.sources.filter((s) => readableSource(data, user, s))
  const linked = sources.filter((source) => item.sourceIds.includes(source.id))
  const cancel = existing ? '/items/' + item.id : '/items'
  const change = (patch: Partial<Item>) => {
    setItem((current) => ({ ...current, ...patch }))
    setError('')
  }
  const link = (sourceId: string) => {
    if (sourceId) change({ sourceIds: [...new Set([...item.sourceIds, sourceId])] })
  }
  const tokens = keywords
    .split(/[،,؛;\n]/)
    .map((k) => k.trim())
    .filter(Boolean)
  const unique = [...new Map(tokens.map((k) => [normalizeArabicText(k), k])).values()]
  const editContent = contentChanged(initial, { ...item, keywords: unique, warnings: initial.warnings })
  const warnings = item.warnings.filter((warning) => !initial.warnings.some((row) => row.id === warning.id))
  const changed = !existing || !!files.length || !!warnings.length || editContent

  function validate(submit: boolean) {
    if (stale) return 'تغيّرت المادة. راجع النسخة الأخيرة قبل التعديل.'
    if (!progress[0].ready) return 'أدخل عنوانًا للمادة أولًا.'
    const missing = progress.filter(
      (c) =>
        !c.ready &&
        (submit ||
          (item.status === 'NEEDS_REVISION' && c.field !== 'sources') ||
          (c.field === 'main-category' && item.primaryCategoryId) ||
          c.field === 'sub-category'),
    )
    if (missing.length) return 'استكمل الحقول التالية قبل الحفظ. ' + missing.map((c) => c.label).join('، ')
    if (unique.length > 50 || unique.some((k) => !hasText(k) || k.length > 100))
      return 'استخدم حتى ٥٠ كلمة مفتاحية، بحد أقصى ١٠٠ حرف لكل منها.'
    if (item.sourceIds.length > 100 || linked.length !== item.sourceIds.length)
      return 'راجع المصادر المختارة وأعد ربطها.'
    if (files.length && !rights) return 'أقرّ بحقوق المرفقات قبل حفظها.'
    if (!changed && needsEdit(item)) return 'نفّذ التعديلات المطلوبة قبل إعادة إرسال المادة للمراجعة.'
    if (!changed && !submit) return 'لم تتغيّر بيانات المادة. عدّل أحد الحقول قبل الحفظ.'
    return ''
  }

  async function save(submit: boolean, reason = '') {
    if (submitLock.current || pending) return
    const problem = validate(submit)
    if (problem) {
      setError(problem)
      setDialog(undefined)
      return
    }
    setError('')
    submitLock.current = true
    let leaving = false
    setOperation(submit ? 'submit' : 'save')
    try {
      if (live) {
        let key = ''
        await runLive(async () => {
          try {
            for (const file of files) await validateAttachment(file, user.maxAttachmentBytes)
            key = await saveItem({
              item: { ...item, keywords: unique },
              editContent, warnings: [...warnings].reverse(), files, submit, reason,
              persisted: (id) => { key = id },
            })
          } catch (error) {
            if (!key) {
              if (error instanceof Error) setError(error.message)
              throw error
            }
            const message = error instanceof Error ? error.message : ''
            throw new Error('حُفظت المادة جزئيًا. راجع المحاذير والمرفقات والحالة قبل إعادة المحاولة. ' + message)
          }
        }, submit ? 'أُرسلت المادة إلى طابور المراجعة' : 'حُفظت المادة')
        if (key) {
          router.replace('/items/' + key)
          leaving = true
        }
        return
      }
      const attachments = [...item.attachments]
      for (const file of files) attachments.push(await readFile(file))
      const key = item.id || id()
      const action = approved
        ? 'تعديل وإعادة للمراجعة'
        : submit
          ? 'إرسال للمراجعة'
          : existing
            ? 'تعديل المادة'
            : 'حفظ مسودة'
      const ok = await commit(
        action,
        key,
        (draft) => {
          if (existing && !editable(currentItem(draft, item), user))
            throw new Error('لم يعد تعديل هذه المادة مسموحًا.')
          if (
            item.sourceIds.some(
              (sid) => !draft.sources.some((s) => s.id === sid && readableSource(draft, user, s)),
            )
          ) {
            throw new Error('تغيرت صلاحية الوصول إلى أحد المصادر. راجع قائمة المصادر.')
          }
          const updated: Item = {
            ...item,
            id: key,
            createdAt: item.createdAt || new Date().toISOString(),
            title: item.title.trim(),
            description: item.description.trim(),
            region: item.region.trim(),
            keywords: unique,
            attachments,
            revisions: [...item.revisions],
          }
          if (!approved && changed)
            logChange(updated, user, existing ? 'تعديل المادة' : 'إنشاء مسودة', existing ? item.status : null)
          if (submit) changeStatus(draft, updated, user, 'IN_REVIEW', approved ? reason : action)
          if (existing) draft.items[draft.items.findIndex((record) => record.id === key)] = updated
          else draft.items.unshift(updated)
        },
        submit ? 'أُرسلت المادة إلى طابور المراجعة' : 'حُفظت المادة',
        reason,
      )
      if (ok) router.replace('/items/' + key)
    } catch (err) {
      setDialog(undefined)
      setError(err instanceof Error ? err.message : 'تعذّرت قراءة المرفق. أعد اختياره.')
    } finally {
      if (!leaving) {
        setOperation(undefined)
        submitLock.current = false
      }
    }
  }

  const close = () => setDialog(undefined)
  return (
    <div className="stack">
      <PageHeader
        title={existing ? 'تعديل المادة' : 'إضافة مادة معرفية'}
        description="انسب المعلومات إلى مصادرها، وتجنّب التشخيص أو تقديم وصفة علاجية شخصية."
      />
      <ReviewNote item={item} />
      {stale && !writing && (
        <WarningCallout>
          تغيّرت المادة منذ فتحها. انسخ تعديلاتك قبل مغادرة الصفحة ثم <Link href={cancel}>راجع النسخة الأخيرة</Link>.
        </WarningCallout>
      )}
      {approved && (
        <WarningCallout>
          تعديل هذه المادة يعيدها إلى المراجعة ويحجبها عن الزوار حتى اعتمادها ونشرها مجددًا.
        </WarningCallout>
      )}
      <form
        className={styles.split}
        aria-busy={writing}
        onSubmit={(event) => {
          event.preventDefault()
          if (!approved) return void save(false)
          const problem = validate(true)
          if (problem) setError(problem)
          else setDialog('confirm')
        }}
      >
        <fieldset disabled={writing} aria-label="محتوى المادة" className={'panel ' + styles.sheet}>
          <section className={styles.block}>
            <h2>بيانات المادة</h2>
            <label>
              عنوان المادة
              <FieldIcon icon={TextT}>
                <input
                  id="item-title"
                  value={item.title}
                  onChange={(e) => change({ title: e.target.value })}
                  maxLength={300}
                  placeholder="مثل الورد الدمشقي في كتب النبات"
                  required
                />
              </FieldIcon>
            </label>
            <div className={styles.pair}>
              <label>
                التصنيف الرئيسي
                <Select
                  icon={FolderSimple}
                  id="main-category"
                  aria-label="التصنيف الرئيسي"
                  value={item.primaryCategoryId}
                  onChange={(e) => change({ primaryCategoryId: e.target.value, subcategoryId: '' })}
                >
                  <option value="">اختر التصنيف</option>
                  {primary.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                التصنيف الفرعي
                <Select
                  icon={TreeStructure}
                  id="sub-category"
                  aria-label="التصنيف الفرعي"
                  disabled={!secondary.length && !item.subcategoryId}
                  value={item.subcategoryId}
                  onChange={(e) => change({ subcategoryId: e.target.value })}
                >
                  <option value="">
                    {secondary.length || item.subcategoryId ? 'دون تصنيف فرعي' : 'لا تتوفر تصنيفات فرعية'}
                  </option>
                  {item.subcategoryId && !secondary.some((c) => c.id === item.subcategoryId) && (
                    <option value={item.subcategoryId} disabled>
                      التصنيف السابق غير متاح، ألغِ اختياره
                    </option>
                  )}
                  {secondary.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <label>
              الوصف المعرفي
              <FieldIcon icon={FileText} multiline>
                <textarea
                  id="description"
                  rows={7}
                  maxLength={50000}
                  value={item.description}
                  onChange={(e) => change({ description: e.target.value })}
                  placeholder="اشرح كيف ورد الموضوع في المصادر وسياقه التاريخي."
                />
              </FieldIcon>
            </label>
            <div className={styles.pair}>
              <label>
                المنطقة أو السياق التراثي
                <FieldIcon icon={MapPin}>
                  <input
                    maxLength={200}
                    value={item.region}
                    placeholder="مثل بلاد الشام"
                    onChange={(e) => change({ region: e.target.value })}
                  />
                </FieldIcon>
              </label>
              <label>
                الكلمات المفتاحية
                <FieldIcon icon={Hash}>
                  <input
                    value={keywords}
                    onChange={(e) => {
                      setKeywords(e.target.value)
                      setError('')
                    }}
                    placeholder="مثل الورد، العطارة"
                  />
                </FieldIcon>
              </label>
            </div>
          </section>
          <section className={styles.block}>
            <div className={styles.row}>
              <h2>المصادر ({linked.length})</h2>
              <Button type="button" variant="secondary" onClick={() => setDialog('source')}>
                <Plus size={18} aria-hidden />
                مصدر جديد
              </Button>
            </div>
            <Select
              icon={BookOpenText}
              id="sources"
              aria-label="ربط مصدر من المكتبة"
              value=""
              onChange={(e) => link(e.target.value)}
            >
              <option value="">اختر مصدرًا من المكتبة لربطه</option>
              {sources
                .filter((s) => !item.sourceIds.includes(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · {SOURCE_TYPE_LABELS_AR[s.type]}
                  </option>
                ))}
            </Select>
            {linked.map((source) => (
              <div className={styles.row} key={source.id}>
                <div>
                  <strong>{source.title}</strong>
                  <p className="muted">
                    {[SOURCE_TYPE_LABELS_AR[source.type], source.author, source.year]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={'إلغاء ربط ' + source.title}
                  onClick={() => change({ sourceIds: item.sourceIds.filter((value) => value !== source.id) })}
                >
                  <LinkBreak size={18} aria-hidden />
                  إلغاء الربط
                </Button>
              </div>
            ))}
          </section>
          <section className={styles.block}>
            <h2>مرفقات المادة</h2>
            <FileLinks files={item.attachments} />
            <label className="attachment-picker">
              <Paperclip size={21} aria-hidden />
              {files.length ? 'تغيير الملفات المختارة' : 'اختيار صور أو ملفات توثيقية'}
              <input
                disabled={live && approved}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  setFiles(Array.from(e.target.files || []))
                  setRights(false)
                  setError('')
                }}
              />
            </label>
            {files.length > 0 && (
              <ul aria-label="المرفقات المختارة" aria-live="polite">
                {files.map((file, index) => <li key={index}><bdi>{file.name}</bdi></li>)}
              </ul>
            )}
            <small className="muted">
              {live && approved
                ? 'يمكن إضافة المرفقات إلى المسودة أو عند طلب التعديل.'
                : 'تُقبل ملفات PDF وPNG وJPEG حتى ' + attachmentLimitLabel(user.maxAttachmentBytes) + ' لكل ملف.'}
            </small>
            {!!files.length && (
              <label className={styles.check}>
                <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
                أقرّ بحقي في رفع هذه المرفقات وإتاحتها للجمهور عند النشر.
              </label>
            )}
          </section>
          <section className={styles.block}>
            <div className={styles.row}>
              <h2>تنبيهات السلامة</h2>
              {live && approved ? (
                <small className="muted">يمكن إضافة محاذير جديدة بعد الإعادة للمراجعة.</small>
              ) : (
                <Button type="button" variant="secondary" onClick={() => setDialog('warning')}>
                  <Plus size={18} aria-hidden />
                  إضافة محذور
                </Button>
              )}
            </div>
            <Warnings warnings={item.warnings} />
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={item.isIncomplete}
                onChange={(e) => change({ isIncomplete: e.target.checked })}
              />
              المعلومات التوثيقية غير مكتملة
            </label>
          </section>
        </fieldset>
        <aside className={'panel ' + styles.save}>
          <h2>متطلبات المراجعة</h2>
          <ul>
            {progress.map((entry) => (
              <li key={entry.field}>
                <a href={'#' + entry.field} data-complete={entry.ready}>
                  {entry.ready ? <CheckCircle weight="fill" size={19} aria-hidden /> : <Circle size={19} aria-hidden />}
                  {entry.label}
                  <span className="sr-only">{entry.ready ? 'مكتمل' : 'مطلوب'}</span>
                </a>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {!approved && (
            <Button
              type="button"
              pending={operation === 'submit'}
              disabled={writing || pending || stale}
              onClick={() => save(true)}
            >
              {operation !== 'submit' && <RtlIcon icon={PaperPlaneTilt} size={18} />}
              {item.status === 'NEEDS_REVISION' ? 'إعادة الإرسال للمراجعة' : 'إرسال للمراجعة'}
            </Button>
          )}
          <Button
            type="submit"
            variant={approved ? 'primary' : 'secondary'}
            pending={operation === 'save'}
            disabled={writing || pending || stale}
          >
            {operation !== 'save' && <FloppyDisk size={18} aria-hidden />}
            {approved
              ? 'حفظ وإعادة للمراجعة'
              : existing && item.status !== 'DRAFT'
                ? 'حفظ التعديلات'
                : 'حفظ مسودة'}
          </Button>
          {writing ? (
            <span aria-disabled="true" className="muted">إلغاء</span>
          ) : (
            <Link className={styles.action} href={cancel}>
              <X size={17} aria-hidden />
              إلغاء
            </Link>
          )}
        </aside>
      </form>
      {dialog === 'source' && <SourceEditor close={close} onSaved={link} />}
      {dialog === 'warning' && (
        <WarningEditor
          close={close}
          save={async (warning) => {
            change({ warnings: [warning, ...item.warnings] })
            return true
          }}
        />
      )}
      {dialog === 'confirm' && (
        <ReasonConfirmDialog
          item={item}
          to="IN_REVIEW"
          editing
          close={close}
          busy={writing}
          confirm={(reason) => save(true, reason)}
        />
      )}
    </div>
  )
}
