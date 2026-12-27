import Link from 'next/link'
import Image from 'next/image'
import { ArchiveSearch, CatalogueError, Recent, SubjectIndex } from '@/components/catalogue'
import { Forward } from '@/components/ui'
import { LIVE } from '@/lib/mode'
import { readCategories, readCards } from '@/lib/public-server'

export default async function Home() {
  const [categories, recent] = LIVE ? await Promise.all([
    readCategories(), readCards(new URLSearchParams({ pageSize: '3' })),
  ]) : []
  const topics = LIVE
    ? (categories?.ok ? categories.data : [])
        .filter((c) => !c.parentId && c.publishedCount > 0)
        .sort((a, b) => b.publishedCount - a.publishedCount)
        .slice(0, 3)
        .map((c) => ({ label: c.nameAr, href: '/archive?categoryId=' + c.id }))
    : ['الورد الدمشقي', 'المخطوطات', 'الرمان', 'الميرمية']
        .map((label) => ({ label, href: '/archive?q=' + encodeURIComponent(label) }))
  return (
    <>
      <section className="mast">
        <div className="container-page">
          <div className="intro">
            <h1>ذاكرة الطبّ الأصيل</h1>
            <p>
              منصة معرفية لتوثيق الموروث الطبي العربي، تجمع المخطوطات والنباتات والخبرات التراثية بمصادرها
              ومراجعاتها العلمية.
            </p>
            <ArchiveSearch />
            {topics.length > 0 && (
              <div className="topics">
                <span>{LIVE ? 'استكشف' : 'بحث شائع'}</span>
                {topics.map(({ label, href }) => (
                  <Link key={href} prefetch={false} href={href}>{label}</Link>
                ))}
              </div>
            )}
          </div>
          <div className="hero-art">
            <Image
              src="/rose-folio.webp"
              alt="مجسّم لوردة دمشقية وغصن زيتون ينبثقان من صفحات كتاب نباتي مفتوح بجوار مهراس نحاسي"
              width={1536}
              height={1024}
              sizes="(max-width: 430px) 70vw, (max-width: 820px) 350px, (max-width: 1370px) 43vw, 570px"
              preload
            />
          </div>
        </div>
      </section>
      <div className="container-page">
        <section className="home-index" id="subjects">
          <SubjectIndex limit={4} entries={categories?.ok ? categories.data : undefined}
            errorStatus={categories && !categories.ok ? categories.status : undefined} />
        </section>
        <section className="latest">
          <div className="section-head">
            <h2>أحدث المواد المنشورة</h2>
            <Link href="/archive">
              تصفّح الأرشيف <Forward />
            </Link>
          </div>
          {recent && !recent.ok ? <CatalogueError status={recent.status} /> :
            <Recent entries={recent?.data.items} />}
        </section>
      </div>
    </>
  )
}
