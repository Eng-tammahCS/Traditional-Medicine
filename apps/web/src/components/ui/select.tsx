'use client'

import {
  Children, Fragment, forwardRef, isValidElement, useId, useImperativeHandle, useRef, useState,
  type ChangeEventHandler, type ComponentPropsWithoutRef, type ReactNode,
} from 'react'
import * as Menu from '@radix-ui/react-select'
import { CaretDown, CaretUp, Check, ListBullets, type Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import './select.css'

type Choice = {
  value: string
  label: string
  disabled?: boolean
  selected?: boolean
}

type SelectProps = Omit<ComponentPropsWithoutRef<'button'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'onInvalid'> & {
  icon?: Icon
  value?: string | number
  defaultValue?: string | number
  required?: boolean
  autoComplete?: string
  onChange?: ChangeEventHandler<HTMLSelectElement>
  onInvalid?: ComponentPropsWithoutRef<'select'>['onInvalid']
}

function text(children: ReactNode): string {
  return Children.toArray(children).map((child) =>
    isValidElement<{ children?: ReactNode }>(child) ? text(child.props.children) : String(child),
  ).join('')
}

type Group = { label: string; disabled?: boolean; options: Choice[] }
type Entry = Choice | Group

function choicesOf(entries: Entry[]) {
  return entries.flatMap((entry) => 'options' in entry ? entry.options : [entry])
}

function entriesOf(children: ReactNode, parentDisabled = false): Entry[] {
  const entries: Entry[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<ComponentPropsWithoutRef<'option'>>(child)) return
    const { children, value, label, selected } = child.props
    const disabled = parentDisabled || child.props.disabled
    if (child.type === Fragment) {
      entries.push(...entriesOf(children, parentDisabled))
    } else if (child.type === 'optgroup') {
      const options = choicesOf(entriesOf(children, disabled))
      if (options.length) entries.push({ label: label ?? '', disabled, options })
    } else if (child.type === 'option') {
      const content = text(children).trim()
      entries.push({ value: String(value ?? content), label: label ?? content, selected, disabled })
    }
  })
  return entries
}

function nativeOption(option: Choice) {
  return <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
}

// Radix hides the page from screen readers while the portalled list is open.
// Also take its controls out of the tab order, restoring them before focus returns.
function isolateListbox(list: HTMLDivElement | null) {
  if (!list?.isConnected) return
  const background = Array.from(list.ownerDocument.body.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(list) && !el.inert &&
      !el.matches('script, style, link, [aria-live], [data-radix-focus-guard]'),
  )
  for (const el of background) el.inert = true
  return () => { for (const el of background) el.inert = false }
}

export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select({
  icon: Symbol = ListBullets, id, name, form, value, defaultValue, disabled, required, autoComplete,
  children, onChange, onInvalid, className, ...props
}, ref) {
  const field = useRef<HTMLSelectElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useImperativeHandle(ref, () => trigger.current!, [])
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const entries = entriesOf(children)
  const choices = choicesOf(entries)
  const first = choices.find((option) => !option.disabled)
  const fallback = choices.find((option) => option.selected) ?? first ?? choices[0]
  const [local, setLocal] = useState(defaultValue)
  const [invalid, setInvalid] = useState(false)
  const current = choices.find((option) => option.value === String(value ?? local ?? fallback?.value)) ?? first
  const selected = current?.value ?? ''
  const locked = disabled || !first

  // Radix handles the interaction. One native field preserves ordinary React
  // change events, empty values, disabled options, validation and FormData.
  function choose(next: string) {
    const select = field.current
    if (!select || select.matches(':disabled') || next === selected) return
    select.value = next
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function optionRow(option: Choice) {
    return (
      <Menu.Item
        key={option.value}
        value={option.value}
        data-value={option.value}
        disabled={option.disabled}
        textValue={option.label}
        className="tm-option"
        aria-selected={selected === option.value}
      >
        <Menu.ItemText>{option.label}</Menu.ItemText>
        <Menu.ItemIndicator className="tm-select-check"><Check size={17} weight="bold" /></Menu.ItemIndicator>
      </Menu.Item>
    )
  }

  return (
    <Menu.unstable_Provider dir="rtl" value={selected} onValueChange={choose}
      disabled={locked} required={required} form={form}>
      <Menu.Trigger
        {...props}
        id={triggerId}
        ref={trigger}
        form={form}
        className={cn('tm-select', className)}
        data-name={name}
        data-value={selected}
        aria-invalid={props['aria-invalid'] ?? (invalid || undefined)}
      >
        <Symbol size={20} weight="duotone" className="tm-select-symbol" aria-hidden />
        <span className="tm-select-caption">
          <Menu.Value placeholder={current?.label ?? 'لا توجد خيارات'}>{current?.label}</Menu.Value>
        </span>
        <Menu.Icon className="tm-select-arrow"><CaretDown size={16} weight="bold" /></Menu.Icon>
      </Menu.Trigger>
      <select
        ref={field}
        hidden
        aria-hidden="true"
        tabIndex={-1}
        form={form}
        name={name}
        value={selected}
        disabled={locked}
        required={required}
        autoComplete={autoComplete}
        onChange={(event) => {
          if (value === undefined) setLocal(event.target.value)
          setInvalid(!event.target.validity.valid)
          onChange?.(event)
        }}
        onInvalid={(event) => {
          onInvalid?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          setInvalid(true)
          trigger.current?.focus()
        }}
      >
        {entries.map((entry, index) => 'options' in entry ? (
          <optgroup key={'group-' + index} label={entry.label} disabled={entry.disabled}>
            {entry.options.map(nativeOption)}
          </optgroup>
        ) : nativeOption(entry))}
      </select>
      <Menu.Portal>
        <Menu.Content
          ref={isolateListbox}
          position="popper"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="tm-select-menu"
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby'] ?? (props['aria-label'] ? undefined : triggerId)}
        >
          <Menu.ScrollUpButton className="tm-select-scroll"><CaretUp size={16} weight="bold" /></Menu.ScrollUpButton>
          <Menu.Viewport className="tm-select-list">
            {entries.map((entry, index) => 'options' in entry ? (
              <Menu.Group key={'group-' + index} className="tm-select-group" aria-disabled={entry.disabled}>
                <Menu.Label className="tm-select-heading">{entry.label}</Menu.Label>
                {entry.options.map(optionRow)}
              </Menu.Group>
            ) : optionRow(entry))}
          </Menu.Viewport>
          <Menu.ScrollDownButton className="tm-select-scroll"><CaretDown size={16} weight="bold" /></Menu.ScrollDownButton>
        </Menu.Content>
      </Menu.Portal>
    </Menu.unstable_Provider>
  )
})
