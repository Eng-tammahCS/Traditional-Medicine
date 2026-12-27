'use client'

import { useState } from 'react'
import { CheckCircle, Flag, Plus, ShieldWarning, Warning, X } from '@phosphor-icons/react'
import { Button, Dialog, WarningCallout } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { saveSafety } from '@/lib/item-actions'
import { date, id, useLibrary } from '@/lib/store'
import {
  WARNING_SEVERITY_LABELS_AR,
  type Item,
  type Severity,
  type Warning as ItemWarning,
} from '@/lib/types'
import { currentItem, hasText, logChange, person, safety } from './rules'
import styles from './items.module.css'

export function WarningEditor({
  close,
  save,
}: {
  close: () => void
  save: (warning: ItemWarning) => Promise<boolean>
}) {
  const { user, pending } = useLibrary()
  const [severity, setSeverity] = useState<Severity>('INFO')
  const [text, setText] = useState('')
  async function add() {
    if (!hasText(text) || pending) return
    if (
      await save({
        id: id(),
        severity,
        text: text.trim(),
        authorId: user.id,
        createdAt: new Date().toISOString(),
      })
    )
      close()
  }
  return (
    <Dialog
      open
      title="إضافة محذور سلامة"
      onClose={() => {
        if (!pending) close()
      }}
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
      >
        <label>
          درجة الأهمية
          <Select
            icon={Flag}
            aria-label="درجة الأهمية"
            disabled={pending}
            value={severity}
            onChange={(event) => setSeverity(event.target.value as Severity)}
          >
            {Object.entries(WARNING_SEVERITY_LABELS_AR).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label>
          نص المحذور
          <FieldIcon icon={ShieldWarning} multiline>
            <textarea
              required
              rows={4}
              disabled={pending}
              maxLength={2000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="اكتب تنبيهًا عامًا، وتجنّب التشخيص أو توجيه وصفة شخصية."
            />
          </FieldIcon>
        </label>
        <p className="muted">سيظهر التنبيه ودرجة أهميته للزوار عند النشر.</p>
        <div className="actions">
          <Button type="submit" pending={pending} disabled={!hasText(text)}>
            {!pending && <Plus size={18} aria-hidden />}
            إضافة المحذور
          </Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={close}>
            <X size={18} aria-hidden />
            إلغاء
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function Warnings({ warnings }: { warnings: ItemWarning[] }) {
  const { data } = useLibrary()
  return warnings.map((warning) => (
    <div key={warning.id} className={styles.warning} data-critical={warning.severity === 'CRITICAL'}>
      <strong className={styles.inline}>
        <Warning size={18} weight="fill" aria-hidden />
        {WARNING_SEVERITY_LABELS_AR[warning.severity]}
      </strong>
      <p className={styles.note}>{warning.text}</p>
      <small>
        {person(data, warning.authorId)} · {date(warning.createdAt)}
      </small>
    </div>
  ))
}

export function ItemSafety({ item }: { item: Item }) {
  const { user, pending, commit, live, runLive } = useLibrary()
  const [open, setOpen] = useState(false)
  const allowed = safety(item, user)
  function apply(warning?: ItemWarning) {
    if (live) return runLive(
      () => saveSafety(item, warning),
      warning ? 'أُضيف المحذور' : 'حُدّثت علامة اكتمال المعلومات',
    )
    const note = warning
      ? 'إضافة محذور سلامة'
      : item.isIncomplete
        ? 'إزالة علامة نقص المعلومات'
        : 'تحديد معلومات غير مكتملة'
    return commit(note, item.id, (draft) => {
      const current = currentItem(draft, item)
      if (!safety(current, user)) throw new Error('لا تتوفر صلاحية التعديل الآن.')
      if (warning) current.warnings.unshift(warning)
      else current.isIncomplete = !current.isIncomplete
      logChange(current, user, note)
    })
  }
  return (
    <section className={styles.block} id="safety">
      <h2>محاذير السلامة</h2>
      {item.isIncomplete && <WarningCallout>المعلومات التوثيقية لهذه المادة غير مكتملة.</WarningCallout>}
      <Warnings warnings={item.warnings} />
      {!item.warnings.length && <p className="muted">لم تُسجّل محاذير لهذه المادة بعد.</p>}
      {allowed && (
        <div className="actions">
          <Button variant="secondary" disabled={pending} onClick={() => setOpen(true)}>
            <Plus size={18} aria-hidden />
            إضافة محذور
          </Button>
          <Button className={styles.completeness} variant="ghost" pending={pending && !open} onClick={() => apply()}>
            {(!pending || open) && (item.isIncomplete
              ? <CheckCircle size={18} aria-hidden />
              : <Flag size={18} aria-hidden />)}
            {item.isIncomplete ? 'إزالة علامة النقص' : 'تمييز المعلومات كغير مكتملة'}
          </Button>
        </div>
      )}
      {open && allowed && <WarningEditor save={apply} close={() => setOpen(false)} />}
    </section>
  )
}
