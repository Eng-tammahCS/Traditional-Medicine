import Link from 'next/link'
import Image from 'next/image'
import { Trail } from '@/components/catalogue'
import { WarningCallout, Forward } from '@/components/ui'
import { LIVE } from '@/lib/mode'
export const metadata = { title: 'عن المنصة' }
export default function About() {
  return (
    <div className="container-page sub-page">
      <Trail current="عن المنصة" />
      <article className="about-page">
        <div className="prose">
          <h1>عن منصة الطب الأصيل</h1>
          <p>
            تجمع المنصة ما ورد في كتب الطب والنبات العربية، وتدوّن الخبرات المتوارثة وأسماءها المحلية. يستطيع
            القارئ تتبّع مصدر كل مادة والتعرّف إلى سياقها التاريخي ومحاذيرها.
          </p>
        </div>
        <Image
          className="reading-room"
          src="/reading-room.webp"
          alt="تصوّر فني لقاعة مطالعة عربية يتسلّل فيها ضوء الشمس من المشربية إلى كتاب نباتي مفتوح"
          width={1122}
          height={1402}
          sizes="(max-width: 820px) 92vw, (max-width: 1370px) 38vw, 510px"
          preload
        />
        <div className="prose about-body">
          <h2>كيف تصل المادة إلى الأرشيف؟</h2>
          <p>
            يُعدّ الباحث وصف المادة ويربطها بمصادرها. يراجع المراجع العلمي الوصف والإسناد، ويشارك المختص الصحي
            في تسجيل المحاذير. وبعد الاعتماد، يتولى مدير المحتوى نشر المادة. وأي تعديل في محتواها يعيدها
            للمراجعة.
          </p>
          <h2>ماذا يعني التوثيق؟</h2>
          <p>
            يشير التوثيق إلى حفظ المادة ونسبتها إلى مصادرها وفحصها ضمن إجراءات المنصة. ولا يعني إثبات الفعالية
            السريرية أو صلاحية الممارسة للاستخدام الطبي.
          </p>
          <WarningCallout>
            المواد متاحة للدراسة والمعرفة فقط. استشر مختصًا صحيًا مؤهلًا بشأن حالتك الصحية.
          </WarningCallout>
          {!LIVE && <p className="muted">
            تستخدم هذه المعاينة مواد توضيحية وحسابات تجريبية. لا تمثل الفهارس المعروضة تحقيقًا علميًا للنصوص
            الأصلية.
          </p>}
          <Link className="btn" href="/archive">
            استكشف الأرشيف <Forward />
          </Link>
        </div>
      </article>
    </div>
  )
}
