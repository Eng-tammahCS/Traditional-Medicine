'use client'
import * as Modal from '@radix-ui/react-dialog'
import { type ReactNode, type ButtonHTMLAttributes, forwardRef } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import {
  ArrowRight,
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  CircleNotch,
  FolderOpen,
  SealCheck,
  Warning,
  X,
  type Icon,
  type IconProps,
} from '@phosphor-icons/react'
import { ITEM_STATUS_LABELS_AR, type Status } from '@/lib/types'
import { DOCUMENTARY_SEAL_TEXT_AR } from '@traditional-medicine/shared'
import { cn } from '@/lib/utils'
import { LIVE } from '@/lib/mode'

export function RtlIcon({ icon: Symbol, size = 19, className, ...props }: IconProps & { icon: Icon }) {
  return <Symbol aria-hidden size={size} className={cn('rtl:-scale-x-100 shrink-0', className)} {...props} />
}
const buttonVariants = cva('btn', {
  variants: {
    variant: { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger' },
  },
  defaultVariants: { variant: 'primary' },
})
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  asChild?: boolean
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { pending, variant, children, className, disabled, asChild, ...rest },
  ref,
) {
  const Element = asChild ? Slot : 'button'
  return (
    <Element
      ref={ref}
      className={cn(buttonVariants({ variant }), className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {asChild ? (
        children
      ) : (
        <>
          {pending && <CircleNotch size={18} aria-hidden className="spin" />}
          {children}
        </>
      )}
    </Element>
  )
})

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  return (
    <Modal.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <Modal.Portal>
        <Modal.Overlay className="modal-overlay" />
        <Modal.Content className="modal-box" dir="rtl" aria-describedby={undefined}>
          <div className="modal-top">
            <Modal.Title>{title}</Modal.Title>
            <Modal.Close className="icon-button" aria-label="إغلاق">
              <X size={21} />
            </Modal.Close>
          </div>
          {children}
        </Modal.Content>
      </Modal.Portal>
    </Modal.Root>
  )
}
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  )
}
export function Empty({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <FolderOpen size={48} weight="duotone" aria-hidden />
      <h2>{title}</h2>
      {description && <p className="muted">{description}</p>}
      {children}
    </div>
  )
}
export function Failure({ retry }: { retry: () => void }) {
  return (
    <div role="alert">
      <Empty
        title="تعذّر تحميل البيانات"
        description={LIVE ? 'تحقق من اتصالك بالخادم ثم أعد المحاولة.' : 'تحقق من إتاحة التخزين المحلي في متصفحك ثم أعد المحاولة.'}
      >
        <Button type="button" onClick={retry}>
          <ArrowClockwise size={19} aria-hidden />
          إعادة المحاولة
        </Button>
      </Empty>
    </div>
  )
}
export function Skeleton({ detail = false }: { detail?: boolean }) {
  return (
    <div
      className={'skeleton' + (detail ? ' skeleton-article' : '')}
      aria-label="جارٍ تحميل المحتوى"
      role="status"
    >
      <span className="sr-only">جارٍ تحميل المحتوى</span>
      <div />
      {[1, 2, 3, 4].map((n) => (
        <div key={n} />
      ))}
    </div>
  )
}
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  const shown = Math.min(last, Math.max(1, page))
  const start = Math.max(1, Math.min(last - 4, shown - 2))
  return (
    <nav className="pagination" aria-label="صفحات النتائج">
      <span aria-live="polite">
        {total ? (shown - 1) * pageSize + 1 : 0} – {Math.min(shown * pageSize, total)} من {total}
      </span>
      {last > 1 && (
        <div>
          <button
            type="button"
            disabled={shown <= 1}
            aria-label="الصفحة السابقة"
            onClick={() => onChange(shown - 1)}
          >
            <RtlIcon icon={CaretLeft} />
          </button>
          {Array.from({ length: Math.min(last, 5) }, (_, i) => start + i).map((n) => (
            <button
              type="button"
              aria-label={'الصفحة ' + n}
              aria-current={n === shown ? 'page' : undefined}
              key={n}
              onClick={() => onChange(n)}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            disabled={shown >= last}
            aria-label="الصفحة التالية"
            onClick={() => onChange(shown + 1)}
          >
            <RtlIcon icon={CaretRight} />
          </button>
        </div>
      )}
    </nav>
  )
}
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="status-badge" data-status={status}>
      {ITEM_STATUS_LABELS_AR[status]}
    </span>
  )
}
export function WarningCallout({ children }: { children: ReactNode }) {
  return (
    <aside className="warning-callout">
      <Warning weight="fill" size={22} aria-hidden />
      <div>{children}</div>
    </aside>
  )
}
export function DocumentarySealBadge() {
  return (
    <span className="doc-seal" title={DOCUMENTARY_SEAL_TEXT_AR}>
      <SealCheck size={19} weight="duotone" aria-hidden />
      مادة توثيقية<span className="sr-only">{DOCUMENTARY_SEAL_TEXT_AR}</span>
    </span>
  )
}
export function Forward() {
  return <RtlIcon icon={ArrowRight} />
}
