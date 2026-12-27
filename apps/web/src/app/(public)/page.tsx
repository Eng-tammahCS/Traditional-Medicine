import Link from 'next/link'
import Image from 'next/image'
import { ArchiveSearch, Recent, SubjectIndex } from '@/components/catalogue'
import { Forward } from '@/components/ui'

export default function Home() {
  return (
    <>
      <section className="mast">
        <div className="container-page">
          <div className="intro">
            <h1>ذاكرة الطبّ العربي</h1>
            <p>
              منصة معرفية لتوثيق الموروث الطبي العربي، تجمع المخطوطات والنباتات والخبرات التراثية بمصادرها
              ومراجعاتها العلمية.
            </p>
            <ArchiveSearch />
            <div className="topics">
              <span>بحث شائع</span>
              {['الورد الدمشقي', 'المخطوطات', 'الرمان', 'الميرمية'].map((word) => (
                <Link key={word} href={'/archive?q=' + encodeURIComponent(word)}>
                  {word}
                </Link>
              ))}
            </div>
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
        <section className="home-index">
          <div className="section-head">
            <h2>تصفّح حسب التصنيف</h2>
            <Link href="/subjects">
              كل التصنيفات <Forward />
            </Link>
          </div>
          <SubjectIndex limit={4} />
        </section>
        <section className="latest">
          <div className="section-head">
            <h2>أحدث المواد المنشورة</h2>
            <Link href="/archive">
              تصفّح الأرشيف <Forward />
            </Link>
          </div>
          <Recent />
        </section>
      </div>
    </>
  )
}
