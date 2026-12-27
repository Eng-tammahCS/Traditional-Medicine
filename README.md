<div align="center">
  <img src="./apps/web/src/app/icon.svg" width="68" height="68" alt="">
  <h1 dir="rtl">منصة الطبّ الأصيل</h1>
  <p dir="rtl"><strong>أرشيف عربي للمخطوطات والنباتات والخبرات التراثية</strong><br>ابحث في المواد المنشورة، وتتبّع مصادرها ومحاذيرها، وأدِر رحلة التوثيق من المسوّدة إلى النشر.</p>
  <p>
    <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-176750?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white">
    <img alt="pnpm 11.10.0" src="https://img.shields.io/badge/pnpm-11.10.0-B36F13?style=flat-square&amp;logo=pnpm&amp;logoColor=white">
    <img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-31658A?style=flat-square&amp;logo=postgresql&amp;logoColor=white">
    <img alt="NestJS 11" src="https://img.shields.io/badge/NestJS-11-B93A54?style=flat-square&amp;logo=nestjs&amp;logoColor=white">
    <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-152D32?style=flat-square&amp;logo=nextdotjs&amp;logoColor=white">
  </p>
  <p dir="rtl">
    <a href="./docs/SETUP.md"><strong>إعداد نسختك وحساب المالك</strong></a>　·　
    <a href="./docs/RUNBOOK.md">التجربة والاختبارات</a>　·　
    <a href="./docs/DEPLOYMENT.md">النشر على خادم</a>　·　
    <a href="./docs/README.md">الوثائق</a>
  </p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/images/home-dark.png">
    <img src="./docs/images/home-light.png" width="100%" alt="الصفحة الرئيسية للطب الأصيل بالعربية، وتظهر خانة البحث ومعرض الصور وبطاقات التصنيفات">
  </picture>
  <p dir="rtl"><sub>لقطة فعلية من المعاينة ببيانات تدريبية　·　<a href="./docs/images/home-light.png">المظهر الفاتح</a>　·　<a href="./docs/images/home-dark.png">المظهر الداكن</a></sub></p>
</div>

<div dir="rtl">

## ابدأ من هنا

تحتاج إلى Git وNode.js 24 وpnpm 11.10.0. نفّذ الأوامر في Bash، واستخدم Git Bash على Windows. إن لم تكن الأدوات جاهزة، اتبع [خطوات التثبيت](./docs/SETUP.md).

</div>

```bash
git clone https://github.com/Eng-tammahCS/Traditional-Medicine.git
cd Traditional-Medicine
pnpm install --frozen-lockfile
```

<div dir="rtl">

اختر مسارًا واحدًا بعد التثبيت. **إذا أردت الدخول ببريدك، اختر مسار حساب المالك.**

| الهدف | الأمر | أين تُحفظ البيانات؟ |
| --- | --- | --- |
| معاينة الواجهة واختيار دور دون قاعدة بيانات | `pnpm dev:demo` | في المتصفح على [منفذ 3210](http://127.0.0.1:3210/login) |
| تجربة النظام كاملًا بحسابات تدريبية | `pnpm start:local` | في `storage/.local/` على جهازك، مع [تعليمات الدخول والإيقاف](./docs/RUNBOOK.md) |
| تشغيل نسختك بحساب المالك | `pnpm db:setup` ثم `pnpm dev` | في قاعدة `DATABASE_URL` التي تحددها أدناه |
| نشر نسخة متصلة على Linux | [دليل النشر](./docs/DEPLOYMENT.md) | في قاعدة دائمة ومجلدات مستقلة عن الإصدار |

## شغّل نسختك بحساب المالك

**١. جهّز قاعدة فارغة** باستخدام PostgreSQL 17 بترميز UTF-8 وامتداد `pg_trgm`. يشرح [دليل الإعداد](./docs/SETUP.md) إنشاء القاعدة والمستخدم على Windows وLinux. أنشئ ملف البيئة في جذر المستودع دون استبدال ملف موجود.

</div>

```bash
test -f .env || cp .env.example .env
```

<div dir="rtl">

**٢. افتح `.env`** وأدخل القيم الأربع الأولى. اترك `SEED_DEMO=false`.

| المتغيّر | القيمة المطلوبة |
| --- | --- |
| `DATABASE_URL` | رابط قاعدة المشروع مع اسم المستخدم وكلمة مروره واسم القاعدة |
| `JWT_SECRET` | مفتاح عشوائي مستقل لتوقيع الجلسات. يضم [القالب](./.env.example) أمر توليده |
| `SEED_ADMIN_EMAIL` | البريد الذي ستستخدمه للدخول إلى لوحة الإدارة |
| `SEED_PASSWORD` | كلمة مرور المالك الأولى، 12 حرفًا على الأقل وحتى 72 بايت بترميز UTF-8 |

**٣. تأكد من اسم القاعدة ثم هيّئها مرة واحدة.** يولّد الأمر عميل Prisma، ويبني الحزمة المشتركة، ويطبّق الترحيلات، ثم ينشئ الأدوار وثمانية تصنيفات وحساب مدير النظام.

</div>

```bash
pnpm db:setup
```

<div dir="rtl">

**٤. احفظ كلمة المالك في مدير كلمات المرور، ثم أفرغ `SEED_PASSWORD` من `.env`.** شغّل التطبيقين بالأمر التالي. يكفي هذا الأمر في مرات التشغيل اللاحقة.

</div>

```bash
pnpm dev
```

<div dir="rtl">

افتح [تسجيل الدخول](http://127.0.0.1:3000/login) بالبريد وكلمة المرور اللذين اخترتهما. ستجد **إدارة الحسابات** في [لوحة التحكم](http://127.0.0.1:3000/dashboard). يبدأ [الأرشيف العام](http://127.0.0.1:3000/archive) فارغًا حتى نشر أول مادة. إذا ظهرت لك أزرار اختيار الدور فتأكد أنك فتحت المنفذ `3000`.

> **حافظ على خصوصية نسختك.** عدّل `.env` محليًا واترك `.env.example` خاليًا من الأسرار. لا تضع مفاتيح أو كلمات مرور في متغيّرات `NEXT_PUBLIC_*`. إعادة التهيئة بالبريد نفسه تحفظ كلمة المرور الحالية، وتغيير البريد قد ينشئ مديرًا إضافيًا.

## كيف تصل المادة إلى القارئ؟

| الخطوة | المسؤول | ما الذي يحدث؟ |
| --- | --- | --- |
| التوثيق | الباحث أو الموثّق | يكتب العنوان والوصف ويختار تصنيفًا رئيسيًا ويربط مصدرًا واحدًا على الأقل |
| المراجعة | المراجع العلمي | يطلب تعديلًا أو يرفض مع توضيح السبب أو يعتمد المادة داخليًا |
| المحاذير | المختص الصحي | يدوّن التحذيرات ويشير إلى نقص المعلومات عند الحاجة |
| النشر | مدير المحتوى | ينشر المادة المعتمدة في الأرشيف أو يسحبها مع توثيق السبب |
| التصفّح | الزائر | يبحث بالعربية ويطّلع على المصادر والمحاذير دون تسجيل |

لا يرى الزائر إلا المواد المنشورة. عند تعديل مادة منشورة تعود للمراجعة وتختفي من الأرشيف العام. توثيق الموروث لا يثبت فعالية علاجية، ومحتوى المنصة لا يغني عن استشارة مختص صحي.

</div>

<details>
<summary dir="rtl"><strong>استعرض الحالات السبع ومسارات النشر والسحب</strong></summary>

```mermaid
flowchart RL
    D["مسوّدة"] --> R["قيد المراجعة"]
    R --> N["تحتاج تعديلًا"]
    N --> R
    R --> X["مرفوضة"]
    R --> A["معتمدة داخليًا"]
    A --> P["منشورة للزائر"]
    A --> R
    P --> R
    A --> H["مؤرشفة"]
    P --> H
    classDef neutral fill:#e7eee9,stroke:#55786e,color:#16342c
    classDef review fill:#fff0ce,stroke:#b37a25,color:#543200
    classDef live fill:#084b40,stroke:#83cbb8,color:#ffffff
    classDef declined fill:#ffe6e1,stroke:#aa4b42,color:#6a241a
    class D,H neutral
    class R,N,A review
    class P live
    class X declined
```

</details>

<div dir="rtl">

## خريطة المشروع

| المسار | ما ستجده |
| --- | --- |
| [apps/web](./apps/web/README.md) | واجهة Next.js العربية، معرض الصور، البحث، لوحة الأدوار وبوابة الطلبات |
| [apps/api](./apps/api/README.md) | خادم NestJS، الجلسات، الصلاحيات، النسخ الاحتياطي والاستعادة |
| [apps/api/prisma](./apps/api/prisma) | مخطط PostgreSQL والترحيلات وبيانات التهيئة |
| [packages/shared](./packages/shared/src) | الأدوار والحالات وعقود البيانات المشتركة |
| [scripts](./scripts) | تشغيل الخدمتين وقواعد التدريب والاختبار المعزولة |

**للمساهمين**　[البناء والاختبارات](./docs/RUNBOOK.md) · [المعمارية والصلاحيات](./docs/ARCHITECTURE.md) · [نظام التصميم](./DESIGN.md) · [سيناريوهات الاستخدام](./docs/SCENARIOS.md) · [فهرس الوثائق](./docs/README.md)

</div>
