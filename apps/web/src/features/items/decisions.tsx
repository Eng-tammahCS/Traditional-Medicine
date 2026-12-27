'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Archive, ClipboardText, FileMagnifyingGlass, GlobeSimple, NotePencil, PencilSimple, SealCheck, X, XCircle,
} from '@phosphor-icons/react'
import { Button, Dialog, DocumentarySealBadge, WarningCallout } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { saveDecision } from '@/lib/item-actions'
import { useLibrary } from '@/lib/store'
import type { Item, Status } from '@/lib/types'
import {
  changeStatus,
  checks,
  chronological,
  currentItem,
  editable,
  hasText,
  needsEdit,
  preparing,
  transitionRule,
} from './rules'
import styles from './items.module.css'

type Decision = Exclude<Status, 'DRAFT'>
const decisionIcons = {
  APPROVED: SealCheck,
  NEEDS_REVISION: NotePencil,
  REJECTED: XCircle,
  IN_REVIEW: FileMagnifyingGlass,
  PUBLISHED: GlobeSimple,
  ARCHIVED: Archive,
}
const prompts: Partial<Record<Decision, string>> = {
  APPROVED: 'دوّن ما تحقّقت منه في النص والمصادر.',
  NEEDS_REVISION: 'حدّد الفقرة المطلوب تعديلها وما ينقصها من توثيق.',
  REJECTED: 'وضّح سبب رفض المادة ليطّلع عليه الموثّق.',
  IN_REVIEW: 'اذكر ما تغيّر ولماذا تستدعي المادة مراجعة جديدة.',
  ARCHIVED: 'وضّح سبب سحب المادة من الأرشيف العام.',
}
const captions = {
  APPROVED: [
    'اعتماد علمي',
    'أؤكد مراجعة الإسناد والمصادر وسلامة الصياغة، وخلوّ النص من الدعوة لاستخدام مواد خطرة أو مجهولة المصدر.',
  ],
  NEEDS_REVISION: ['طلب تعديل', 'ستعود المادة إلى موثّقها مع ملاحظاتك، ويمكنه إعادة إرسالها بعد التعديل.'],
  REJECTED: ['رفض المادة', 'سيُحفظ القرار وسببه في السجل ويصل إشعار إلى الموثق. ينتهي مسار المادة بالرفض.'],
  IN_REVIEW: ['إعادة للمراجعة', 'ستُحجب المادة عن الزوار إلى أن تُعتمد ويُنشر محتواها مجددًا.'],
  PUBLISHED: [
    'نشر المادة',
    'ستظهر المادة في الأرشيف العام مع مصادرها ومرفقاتها ومحاذيرها. تحقّق من اكتمالها قبل النشر.',
  ],
  ARCHIVED: [
    'أرشفة المادة',
    'ستُحجب المادة عن الزوار ويُحفظ سبب سحبها في سجلها. لا يمكن استئناف نشرها بعد الأرشفة.',
  ],
}

function decision(item: Item, to: Decision, editing = false) {
  if (to === 'IN_REVIEW' && preparing(item))
    return ['إرسال للمراجعة', 'سيتوقف تعديل المادة حتى يطلب المراجع تعديلها.']
  if (to === 'IN_REVIEW' && editing) return ['حفظ وإعادة للمراجعة', captions.IN_REVIEW[1]]
  return captions[to]
}

export function ReasonConfirmDialog({
  item,
  to,
  close,
  confirm,
  editing,
  busy,
}: {
  item: Item
  to: Decision
  close: () => void
  confirm: (note: string) => Promise<void>
  editing?: boolean
  busy?: boolean
}) {
  const { user, pending } = useLibrary()
  const [note, setNote] = useState('')
  const rule = transitionRule(item, user, to)
  const required = rule?.requiresNotesOrReason
  const [title, description] = decision(item, to, editing)
  const DecisionIcon = decisionIcons[to]
  const labels: Record<Decision, string> = {
    NEEDS_REVISION: 'ملاحظات التعديل',
    REJECTED: 'سبب الرفض',
    IN_REVIEW: 'سبب الإعادة للمراجعة',
    APPROVED: 'ملاحظات المراجعة (اختياري)',
    ARCHIVED: 'سبب الأرشفة أو السحب',
    PUBLISHED: '',
  }
  const limit = item.status === 'IN_REVIEW' ? 4000 : 2000
  const danger = to === 'ARCHIVED' || to === 'REJECTED'
  const waiting = pending || busy
  return (
    <Dialog
      open
      title={title}
      onClose={() => {
        if (!waiting) close()
      }}
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (!waiting && rule && (!required || hasText(note))) void confirm(note.trim())
        }}
      >
        <strong className={styles.subject}>{item.title}</strong>
        <p>{description}</p>
        {to === 'PUBLISHED' && <DocumentarySealBadge />}
        {(required || to === 'APPROVED') && (
          <div className={styles.reason}>
            <label htmlFor="decision-reason">{labels[to]}</label>
            <FieldIcon icon={ClipboardText} multiline>
              <textarea
                id="decision-reason"
                disabled={waiting}
                rows={4}
                maxLength={limit}
                required={required}
                placeholder={prompts[to]}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                aria-describedby="decision-count"
              />
            </FieldIcon>
            <small id="decision-count" className="muted">
              {note.length} من {limit} حرف
            </small>
          </div>
        )}
        <div className="actions">
          <Button
            type="submit"
            variant={danger ? 'danger' : 'primary'}
            pending={waiting}
            disabled={!rule || (required && !hasText(note))}
          >
            {!waiting && <DecisionIcon size={18} aria-hidden />}
            {title}
          </Button>
          <Button type="button" variant="secondary" disabled={waiting} onClick={close}>
            <X size={18} aria-hidden />
            إلغاء
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function ItemDecisions({ item }: { item: Item }) {
  const { data, user, commit, live, runLive } = useLibrary()
  const [target, setTarget] = useState<Decision>()
  const targets = (Object.keys(captions) as Decision[]).filter((to) => transitionRule(item, user, to))
  const missing = checks(data, item).filter((entry) => !entry.ready)
  const canEdit = editable(item, user)
  async function apply(to: Decision, note: string) {
    if (live) {
      const saved = await runLive(() => saveDecision(item, to, note), 'حُفظ الإجراء في سجل المادة')
      if (saved) setTarget(undefined)
      return
    }
    const [label] = decision(item, to)
    const ok = await commit(
      label,
      item.id,
      (draft) => {
        changeStatus(draft, currentItem(draft, item), user, to, note)
      },
      'حُفظ الإجراء في سجل المادة',
      note,
    )
    if (ok) setTarget(undefined)
  }
  if (!targets.length && !canEdit) return null
  return (
    <section className={styles.block}>
      <h2>{item.status === 'IN_REVIEW' ? 'قرار المراجعة' : 'إجراءات المادة'}</h2>
      {item.status === 'IN_REVIEW' && (
        <p className="muted">تحقّق من موثوقية النسبة وسلامة الصياغة قبل الاعتماد.</p>
      )}
      {needsEdit(item) && (
        <p className="muted">احفظ التعديلات المطلوبة قبل إعادة إرسال المادة للمراجعة.</p>
      )}
      {!!missing.length && targets.some((to) => ['PUBLISHED', 'IN_REVIEW', 'APPROVED'].includes(to)) && (
        <WarningCallout>يلزم استكمال {missing.map((x) => x.label).join('، ')}.</WarningCallout>
      )}
      <div className="actions">
        {canEdit && (
          <Link href={'/items/' + item.id + '/edit'} className="btn btn-secondary">
            <PencilSimple size={18} aria-hidden />
            تعديل المادة
          </Link>
        )}
        {targets.map((to) => {
          const danger = to === 'ARCHIVED' || to === 'REJECTED'
          const main = to === 'APPROVED' || to === 'PUBLISHED' || preparing(item)
          const DecisionIcon = decisionIcons[to]
          return (
            <Button
              key={to}
              variant={danger ? 'danger' : main ? 'primary' : 'secondary'}
              disabled={
                (to === 'IN_REVIEW' && needsEdit(item)) ||
                (!!missing.length && ['PUBLISHED', 'IN_REVIEW', 'APPROVED'].includes(to))
              }
              onClick={() => setTarget(to)}
            >
              <DecisionIcon size={18} aria-hidden />
              {decision(item, to)[0]}
            </Button>
          )
        })}
      </div>
      {target && (
        <ReasonConfirmDialog
          item={item}
          to={target}
          close={() => setTarget(undefined)}
          confirm={(note) => apply(target, note)}
        />
      )}
    </section>
  )
}

export function ReviewNote({ item }: { item: Item }) {
  const labels: Partial<Record<Status, string>> = {
    NEEDS_REVISION: 'التعديلات المطلوبة',
    REJECTED: 'سبب الرفض',
    ARCHIVED: 'سبب الأرشفة',
  }
  const label = labels[item.status]
  const note = chronological(item).find(
    (r) => r.toStatus === item.status && r.fromStatus !== r.toStatus,
  )?.note
  if (!label || !note) return null
  return (
    <WarningCallout>
      <strong>{label}</strong>
      <span className={styles.note}>{note}</span>
    </WarningCallout>
  )
}
