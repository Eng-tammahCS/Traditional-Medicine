import type { ReactNode } from 'react'
import { PublicHeader, PublicFooter } from '@/components/public-nav'
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main id="content" className="public-main">
        {children}
      </main>
      <PublicFooter />
    </>
  )
}
