import Link from 'next/link'
import { Books } from '@phosphor-icons/react/ssr'
import { Trail } from '@/components/catalogue'
import { Empty } from '@/components/ui'

export default function Unavailable() {
  return (
    <div className="container-page sub-page">
      <Trail current="المادة غير متاحة" archive />
      <Empty title="المادة غير متاحة" description="لم نعثر على مادة منشورة بهذا الرابط.">
        <Link href="/archive" className="btn">
          <Books size={19} aria-hidden />
          العودة إلى الأرشيف
        </Link>
      </Empty>
    </div>
  )
}
