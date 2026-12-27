'use client'

import * as Drawer from '@radix-ui/react-dialog'
import { List, X } from '@phosphor-icons/react'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { Brand } from './brand'

export function NavigationDrawer({ admin = false, children }: { admin?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia(admin ? '(width > 1080px)' : '(width > 820px)')
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false) }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [admin, open])
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger
        className={'icon-button ' + (admin ? 'work-menu' : 'site-menu')}
        aria-label={admin ? 'فتح قائمة الإدارة' : 'فتح قائمة الأقسام'}
      >
        <List size={24} aria-hidden />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="drawer-shade" />
        <Drawer.Content
          dir="rtl"
          aria-describedby={undefined}
          className={'navigation-drawer' + (admin ? ' work-mobile' : '')}
          onClick={(event) => {
            if ((event.target as Element).closest('a')) setOpen(false)
          }}
        >
          <Drawer.Title className="sr-only">{admin ? 'لوحة التحكم' : 'أقسام المنصة'}</Drawer.Title>
          <div className="drawer-head">
            <Drawer.Close className="icon-button" aria-label="إغلاق القائمة">
              <X size={22} aria-hidden />
            </Drawer.Close>
            <Brand />
          </div>
          <div className="drawer-scroll">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
