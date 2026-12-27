import Image from 'next/image'
import { CatalogueError, SubjectIndex, Trail } from '@/components/catalogue'
import { LIVE } from '@/lib/mode'
import { readCategories } from '@/lib/public-server'
export const metadata = { title: 'التصنيفات' }
export default async function Subjects() {
  const categories = LIVE ? await readCategories() : undefined
  return (
    <div className="container-page sub-page">
      <Trail current="التصنيفات" />
      <h1>تصنيفات الأرشيف</h1>
      <p className="lead">اختر موضوعًا لاستعراض مواده المنشورة ومصادرها.</p>
      <Image
        className="specimen-banner"
        alt="غصن زيتون ورمّانة ووردة دمشقية حول رسم نباتي وميزان نحاسي"
        src="/specimens.webp"
        width={2172}
        height={724}
        sizes="(max-width: 1370px) 92vw, 1220px"
        preload
      />
      {categories && !categories.ok ? <CatalogueError status={categories.status} /> :
        <SubjectIndex entries={categories?.data} />}
    </div>
  )
}
