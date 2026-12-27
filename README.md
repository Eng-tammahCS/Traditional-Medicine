# منصة الطب الأصيل — Traditional Medicine Platform

**منظومة حوكمة معرفية رقمية لتوثيق الخبرات والموروث الطبي العربي الصحيح بمصادره ومحاذير سلامته**

[![Package Manager](https://img.shields.io/badge/pnpm-11.10.0-F69220?style=flat-square&logo=pnpm)](./pnpm-workspace.yaml)
[![Backend](https://img.shields.io/badge/Backend-NestJS_%2B_Prisma-E0234E?style=flat-square&logo=nestjs)](./apps/api/README.md)
[![Database](https://img.shields.io/badge/Database-PostgreSQL_17-336791?style=flat-square&logo=postgresql)](./docs/ARCHITECTURE.md)
[![Frontend](https://img.shields.io/badge/Frontend-Next.js_App_Router_RTL-0E1C2A?style=flat-square&logo=next.js)](./apps/web/README.md)
[![Design System](https://img.shields.io/badge/Design_Craft-Impeccable_Sovereign_RTL-0B3D33?style=flat-square)](./DESIGN.md)

---

## ميثاق الهوية والسلامة (Safety & Documentary Charter)

> **منصة الطب الأصيل** أرشيف أكاديمي وتوثيقي مُحكَّم لحفظ المعرفة التراثية العربية وربطها بمصادرها ومراجعتها علميًا قبل النشر.
>
> **المنصة لا تقدم تشخيصًا طبيًا، ولا استشارات، ولا وصفات علاجية شخصية، وليست بديلًا عن الطبيب أو المختص الصحي أو المؤسسات الصحية.**
>
> يُقصد بكلمة **«الصحيح»** في هوية المشروع: المحتوى **الموثَّق بمصادره والمراجَع وفق ضوابط المنصة**، وليس الإثبات السريري الحديث.

---

## المكدس الهندسي المعتمد (Technology Stack)

| الطبقة | التقنية المعتمدة | الدور الهندسي |
|---|---|---|
| **إدارة الحزم والمونوريبو** | `pnpm Workspaces` (`pnpm@11.10.0`) | إدارة حصرية للحزم وعزل نظيف بين `apps/*` و`packages/*` |
| **الخادم الخلفي (`apps/api`)** | `NestJS` + `TypeScript` + `Swagger OpenAPI` | حوكمة الصلاحيات (`RBAC`)، آلة الحالات السبع، التحقق، والتدقيق |
| **قاعدة البيانات والـ ORM** | `PostgreSQL 17` + `Prisma ORM` | تخزين علائقي `UTF-8` بمعاملات ذرية وسجل تدقيق غير قابل للحذف |
| **الواجهة الأمامية (`apps/web`)** | `Next.js (App Router)` + `Tailwind CSS v4` + `shadcn/ui (Radix RTL)` | بوابة أرشيف عامة (`SSR`) ولوحة تحكم مؤسسية بدعم `RTL` أصيل |
| **الهوية البصرية والخطوط** | مهارة `Impeccable` + `IBM Plex Sans Arabic` & `Amiri` + `@phosphor-icons/react` | هوية «الأرشيف السيادي الرصين» بلوحة ألوان `OKLCH` رسمية وتباين `WCAG AA/AAA` |
| **العقود المشتركة (`packages/shared`)** | `@traditional-medicine/shared` | مصدر الحقيقة الموحد للأدوار الستة والحالات السبع وجدول الانتقالات |

---

## دورة حوكمة المادة المعرفية (7-State Governance Workflow)

```mermaid
stateDiagram-v2
  [*] --> DRAFT: إنشاء الباحث/الموثق (مسودة)
  DRAFT --> IN_REVIEW: إرسال للمراجعة (عنوان + تصنيف + وصف + مصدر >= 1)
  IN_REVIEW --> NEEDS_REVISION: طلب تعديل (مراجع علمي + ملاحظات إلزامية)
  NEEDS_REVISION --> IN_REVIEW: تعديل وإعادة إرسال (الباحث)
  IN_REVIEW --> REJECTED: رفض (مراجع علمي + سبب إلزامي)
  IN_REVIEW --> APPROVED: اعتماد علمي (مراجع علمي)
  APPROVED --> PUBLISHED: نشر للجمهور (مدير المحتوى + ختم توثيقي)
  PUBLISHED --> IN_REVIEW: إعادة للمراجعة عند تعديل جوهري
  APPROVED --> ARCHIVED: أرشفة / سحب (سبب إلزامي + AuditLog)
  PUBLISHED --> ARCHIVED: أرشفة / سحب عاجل (إخفاء فوري + AuditLog)
```

- **قاعدة الظهور العام (`BR-015`):** لا يظهر للزوار وفي البحث العام إلا ما وصل إلى حالة **`PUBLISHED` (`منشور`)** حصراً.

---

## هيكلة المستودع (Repository Architecture)

```text
traditional-medicine-platform/
├── .cursor/
│   ├── rules/                     # قواعد التوجيه المستمرة للوكيل (.mdc)
│   └── skills/                    # مهارة حوكمة المشروع
├── .agents/skills/                # قواعد الحوكمة لبيئات الوكلاء المتعددة
├── apps/
│   ├── api/                       # [المرحلة 1] الخادم الخلفي NestJS + Prisma
│   └── web/                       # [المرحلة 2] الواجهة الأمامية Next.js RTL + Impeccable
├── packages/
│   └── shared/                    # العقود والتعدادات المشتركة بين الباك إند والفرونت إند
├── docs/
│   ├── README.md                  # فهرس الوثائق الهندسية
│   ├── SRS.md                     # مواصفات متطلبات البرمجيات (AM-SRS-001 v1.0)
│   ├── ARCHITECTURE.md            # المعمارية التفصيلية ومخطط ERD ومصفوفة RBAC
│   ├── DESIGN.md                  # نظام التصميم الرسمي والهوية البصرية (Impeccable)
│   ├── EXECUTION_PLAN.md          # الخطة التنفيذية ثلاثية المراحل المعزولة
│   ├── SCENARIOS.md               # السيناريوهات التشغيلية المعتمدة (UC-001..004)
│   ├── FUTURE_WORK.md             # خارطة الأعمال والميزات المرحّلة للمستقبل (FUT-01..16)
│   ├── DECISIONS_LOG.md           # سجل حسم القضايا الـ 22 وإزالة التعارضات
│   └── reference/                 # الوثيقة الأصلية للمشروع (PDF)
├── storage/                       # مسارات التخزين المحلي للمرفقات والنسخ الاحتياطية (v1)
├── AGENTS.md                      # الدستور الهندسي المركزي للوكيل الذكي
├── DESIGN.md                      # مرجع الرموز البصرية الجذري لمهارة Impeccable
├── .env.example                   # قالب متغيرات البيئة القياسي
├── pnpm-workspace.yaml            # تعريف مساحات عمل pnpm
└── package.json                   # إعدادات المونوريبو والسكربتات الموحدة
```

---

## الخطة التنفيذية ثلاثية المراحل (Three-Stage Execution Roadmap)

تُنفَّذ المنصة عبر **3 مراحل مستقلة ومعزولة تمامًا** وفق [docs/EXECUTION_PLAN.md](./docs/EXECUTION_PLAN.md)، بحيث لا يُخلط تنفيذ مرحلتين في دورة واحدة:

| المرحلة | النطاق الحصري | الحالة |
|---|---|---|
| **0. التأسيس والحوكمة** | تنظيف المستودع، توحيد `SRS`، المعمارية، نظام التصميم `Impeccable`، قواعد `AGENTS.md` و`.cursor/rules`، وهيكل المونوريبو | **مكتمل** |
| **1. قاعدة البيانات والخادم** | [الخادم](./apps/api/README.md) مع 15 جدولًا، و50 عملية HTTP، ومراجعة الصلاحيات والنسخ والاستعادة على PostgreSQL 17 | اجتازت فحوص المرحلة الأولى |
| **2. الواجهة والهوية البصرية** | [الأرشيف ولوحة التحكم](./apps/web/README.md) بالعربية مع تجربة خمسة أدوار وبيانات محلية | اجتازت فحوص المعاينة المستقلة |
| **3. التكامل والاختبار النهائي** | ربط الجلسات والمحتوى والتخزين بالخادم، واختبارات الرحلة الكاملة والأمان، ودليل التسليم | مرحلة لاحقة |

---

## البدء السريع للمطورين (Quick Start)

استخدم Node.js 24 وpnpm 11.10.0 من جذر المشروع. لمعاينة الواجهة وحدها، شغّل الأمرين التاليين.

```bash
pnpm install --frozen-lockfile
pnpm dev:web
```

افتح [الأرشيف](http://localhost:3000/) أو [الدخول التجريبي](http://localhost:3000/login). تُحفظ بيانات التجربة محليًا في المتصفح. لا تُدخل بيانات حقيقية. تشغيل الخادم بالتوازي لا يربط المعاينة بقاعدة البيانات.

### بناء المشروع وفحصه

```bash
pnpm db:generate
pnpm build
pnpm lint
pnpm test
```

- يشغّل `pnpm verify:api` فحصًا مستقلًا بقاعدة مؤقتة. يتطلب أدوات PostgreSQL 17. اتبع [دليل الخادم](./apps/api/README.md) لتجهيز قاعدة دائمة ومتغيرات البيئة.
- يشغّل `pnpm verify:web` اختبارات المتصفح على الواجهة المحلية بعد تشغيلها. راجع [دليل المعاينة](./apps/web/README.md) لضبط المنفذ والمتصفح.
- يفحص `pnpm ui:detect` ملفات الواجهة باستخدام Impeccable. تتضمن النسخة قواعد حوكمة المشروع ومرجع التصميم. تُثبَّت أدوات المحرّر الخارجية محليًا عند الحاجة.

---

## البوابة السريعة للوثائق الحاكمة

- [فهرس الوثائق الكامل (`docs/README.md`)](./docs/README.md)
- [مواصفات المتطلبات (`docs/SRS.md`)](./docs/SRS.md)
- [المعمارية الهندسية (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [نظام التصميم والهوية (`docs/DESIGN.md`)](./docs/DESIGN.md)
- [الخطة التنفيذية ثلاثية المراحل (`docs/EXECUTION_PLAN.md`)](./docs/EXECUTION_PLAN.md)
- [الأعمال المرحَّلة للمستقبل (`docs/FUTURE_WORK.md`)](./docs/FUTURE_WORK.md)
