import { Suspense } from 'react'
import { Skeleton } from '@/components/ui'
import { Trail } from '@/components/catalogue'
import ArchiveView from './view'
import './archive.css'
export const metadata = { title: 'الأرشيف المعرفي' }
export default function Archive() {
  return (
    <div className="container-page sub-page">
      <Trail current="الأرشيف المعرفي" />
      <h1 className="archive-title">الأرشيف المعرفي</h1>
      <Suspense fallback={<Skeleton />}>
        <ArchiveView />
      </Suspense>
    </div>
  )
}
