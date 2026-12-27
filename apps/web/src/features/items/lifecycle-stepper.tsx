'use client'

import { useState } from 'react'
import { Check, DotOutline } from '@phosphor-icons/react'
import { ITEM_STATUS_LABELS_AR, KnowledgeItemStatus as Status, type Status as ItemStatus } from '@/lib/types'
import styles from './lifecycle.module.css'

const path: ItemStatus[] = [Status.DRAFT, Status.IN_REVIEW, Status.APPROVED, Status.PUBLISHED]
const explanation: Record<ItemStatus, string> = {
  DRAFT: 'يُعدّ الموثق نص المادة ويضيف تصنيفها ومصادرها قبل إرسالها للمراجعة.',
  IN_REVIEW: 'يتحقق المراجع من صحة الإسناد وسلامة الصياغة. يتوقف التعديل أثناء المراجعة.',
  NEEDS_REVISION: 'تعود المادة إلى الموثق لتنفيذ الملاحظات ثم إرسالها للمراجعة مجددًا.',
  APPROVED: 'اجتازت المادة المراجعة العلمية. تظل داخلية حتى ينشرها مدير المحتوى.',
  REJECTED: 'انتهت المراجعة برفض المادة. يبقى سبب الرفض في سجل القرارات.',
  PUBLISHED: 'تظهر المادة في الأرشيف العام مع مصادرها ومحاذيرها.',
  ARCHIVED: 'تُحجب المادة عن الزوار ويُحفظ سبب الأرشفة في سجلها.',
}

export function LifecycleStepper({ status, wasPublished }: { status: ItemStatus; wasPublished?: boolean }) {
  const [selected, setSelected] = useState<ItemStatus>()
  const stages = path.slice()
  if (status === Status.NEEDS_REVISION || status === Status.REJECTED) stages.splice(2, 2, status)
  if (status === Status.ARCHIVED) stages.splice(wasPublished ? 4 : 3, 1, status)
  const current = stages.findIndex((stage) => status === stage)
  return (
    <div className={styles.lifecycle} data-stage={status}>
      <ol aria-label="مراحل توثيق المادة">
        {stages.map((stage, index) => (
          <li key={stage} data-past={index < current} data-active={index === current}>
            <button
              type="button"
              aria-current={stage === status ? 'step' : undefined}
              aria-pressed={selected === stage}
              onClick={() => setSelected(stage === selected ? undefined : stage)}
            >
              <span aria-hidden="true">
                {index < current ? (
                  <Check size={15} />
                ) : index === current ? (
                  <DotOutline size={24} weight="fill" />
                ) : (
                  index + 1
                )}
              </span>
              {ITEM_STATUS_LABELS_AR[stage]}
            </button>
          </li>
        ))}
      </ol>
      <div role="status">{selected && <p>{explanation[selected]}</p>}</div>
    </div>
  )
}
