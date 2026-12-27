import type { ReactNode } from 'react'
import { PublicHeader, PublicFooter } from '@/components/public-nav'
import { CatalogueRefresh } from '@/components/catalogue'
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <CatalogueRefresh />
      <main id="content" className="public-main">
        {children}
      </main>
      <PublicFooter />
    </>
  )
}
