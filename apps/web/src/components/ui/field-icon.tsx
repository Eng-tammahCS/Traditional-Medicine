import type { Icon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export function FieldIcon({
  icon: Glyph,
  multiline = false,
  children,
}: {
  icon: Icon
  multiline?: boolean
  children: ReactNode
}) {
  return (
    <span className={multiline ? 'field-icon field-multiline' : 'field-icon'}>
      <Glyph size={20} aria-hidden />
      {children}
    </span>
  )
}
