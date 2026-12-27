import Link from 'next/link'
import { PublicHeader } from '@/components/public-nav'
import { Empty, Forward } from '@/components/ui'
export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <main id="content">
        <Empty title="الصفحة غير متاحة" description="تحقّق من الرابط أو تصفّح الأرشيف للعثور على المادة.">
          <Link href="/archive" className="btn">
            العودة للأرشيف <Forward />
          </Link>
        </Empty>
      </main>
    </>
  )
}
