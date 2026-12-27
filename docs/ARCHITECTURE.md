# وثيقة المعمارية الهندسية للنظام (System Architecture)
## منصة الطب الأصيل

**رقم الوثيقة:** AM-ARC-001<br>
**الإصدار:** 1.0<br>
**المرجع الحاكم للمتطلبات:** [docs/SRS.md](./SRS.md) (`AM-SRS-001 v1.0`)<br>
**المرجع الحاكم للتصميم:** [docs/DESIGN.md](./DESIGN.md) (`AM-DES-001 v1.0`)

---

## 1. النظرة المعمارية العامة (Architectural Overview)

يُبنى نظام **منصة الطب الأصيل** وفق معمارية **المونوريبو المعياري (`pnpm Workspaces Monorepo`)** التي تفصل فصلاً حاسمًا بين الخادم الخلفي (`NestJS API`) والواجهة الأمامية (`Next.js App Router`) مع مشاركة العقود والتعدادات الصارمة عبر حزمة مشتركة (`@traditional-medicine/shared`) وقاعدة بيانات علائقية موحّدة (`PostgreSQL 17`).

```mermaid
flowchart TB
  subgraph Client["طبقة العرض — apps/web (Next.js App Router + RTL + Impeccable)"]
    PublicUI["البوابة العامة للأرشيف (SSR)\nالبحث + تفاصيل المنشور + شريط السلامة الثابت"]
    DashUI["لوحة التحكم المحمية (RBAC UI)\nالباحث | المراجع العلمي | المختص الصحي | مدير المحتوى | مدير النظام"]
  end

  subgraph Shared["العقود المشتركة — packages/shared"]
    Contracts["الأدوار الستة | الحالات السبع | أنواع المصادر الستة | جدول الانتقالات"]
  end

  subgraph Server["طبقة التطبيقات والحوكمة — apps/api (NestJS)"]
    Guards["حراس الأمان: JwtAuthGuard + RolesGuard + ActiveUserGuard"]
    Controllers["REST Controllers (/api/v1/*) + Swagger OpenAPI + ValidationPipe"]
    StateMachine["ItemStateMachineService\n(إنفاذ الانتقالات الـ 9 + قفل المراجعة + سجل التعديلات)"]
    Modules["Domain Services:\nUsers | Categories | Sources | Items | Reviews | Warnings | Search | Reports | Notifications | Backup"]
    PrismaSvc["PrismaService ($transaction Atomic Writes)"]
  end

  subgraph Data["طبقة البيانات والتخزين المحلي"]
    PG[("PostgreSQL 17 (UTF-8)\n12 Core Entities + Revisions + Notifications + SearchLogs")]
    LocalFS[("Local File Storage\nstorage/uploads/ & storage/backups/")]
  end

  PublicUI -->|"HTTPS REST JSON (GET المنشور فقط)"| Controllers
  DashUI -->|"HTTPS REST + HttpOnly JWT Cookie"| Guards
  Guards --> Controllers
  Controllers --> StateMachine
  Controllers --> Modules
  StateMachine --> PrismaSvc
  Modules --> PrismaSvc
  Modules --> LocalFS
  PrismaSvc --> PG
  Client -.-> Contracts
  Server -.-> Contracts
```

### المكدس التقني النهائي المعتمد

| الطبقة | التقنية المعتمدة | مبررات الاختيار الهندسي |
|---|---|---|
| **مدير الحزم ومساحة العمل** | `pnpm` (`pnpm@11.10.0`) | عزل صارم للاعتماديات، سرعة عالية، وإدارة نظيفة للمونوريبو (`apps/*`, `packages/*`) |
| **الخادم الخلفي (`apps/api`)** | `NestJS` (TypeScript) | معمارية وحدات (`Modules`) وحقن اعتماديات (`DI`) وحراس صلاحيات (`Guards`) مثالية لنظام حوكمة ومراجعة متعدد الأدوار |
| **قاعدة البيانات والـ ORM** | `PostgreSQL 17` + `Prisma ORM` | سلامة مرجعية صارمة، معاملات ذرية (`Transactions`)، فهرسة نصية عربية بترميز `UTF-8`، وترحيلات (`Migrations`) مضمونة الأنواع |
| **الواجهة الأمامية (`apps/web`)** | `Next.js (App Router)` + `Tailwind CSS v4` + `shadcn/ui (Radix RTL)` | أداء فائق وفهرسة ممتازة للأرشيف العام (`SSR`) مع مكونات لوحة تحكم عالية الاعتمادية تدعم `RTL` أصليًا |
| **الهوية البصرية والأيقونات** | مهارة `Impeccable` + `@phosphor-icons/react` + `IBM Plex Sans Arabic` & `Amiri` | هوية مؤسسية عربية أصيلة خالية من أنماط الذكاء الاصطناعي المكررة مع تباين `WCAG AA/AAA` |
| **إدارة حالة البيانات في الواجهة** | `@tanstack/react-query` + `react-hook-form` + `zod` | تغذية راجعة فورية (`isPending`, `Skeletons`, `Invalidation`) وتحقق متطابق مع الخادم |
| **توثيق الـ API والاختبارات** | `Swagger / OpenAPI` + `Jest` + `Supertest` + `Playwright` | عقود موثقة تلقائيًا واختبارات وحدات وتكامل و`E2E` شاملة |

---

## 2. معمارية الخادم الخلفي (`apps/api` — NestJS Modular Architecture)

يُنظَّم `apps/api/src/` في وحدات مجالية واضحة الحدود:

```text
apps/api/
├── prisma/
│   ├── schema.prisma                # المخطط الكامل لقاعدة البيانات
│   ├── migrations/                  # سجل ترحيلات PostgreSQL
│   └── seed.ts                      # البذور التأسيسية (الأدوار الـ 6، التصنيفات الـ 8، حساب المدير)
└── src/
    ├── common/                      # الحراس (Guards)، المزخرفات (@Roles, @CurrentUser)، الفلاتر، والـ Interceptors
    ├── config/                      # التحقق من متغيرات البيئة (ConfigModule + Zod/Joi)
    ├── prisma/                      # PrismaModule & PrismaService
    ├── auth/                        # تسجيل الدخول، HttpOnly JWT، تغيير كلمة المرور، فحص تفعيل الحساب
    ├── users/                       # إدارة المستخدمين وتعيين الدور الواحد وتفعيل/تعطيل الحسابات
    ├── categories/                  # إدارة شجرة التصنيفات الرئيسية والفرعية
    ├── sources/                     # إدارة المصادر بأنواعها الستة
    ├── knowledge-items/             # إدارة المواد + ItemStateMachineService + سجل التعديلات
    ├── reviews/                     # طابور المراجعة وقرارات (الاعتماد / طلب التعديل / الرفض)
    ├── publishing/                  # النشر عبر مدير المحتوى والأرشفة/السحب العاجل
    ├── warnings/                    # إدارة محاذير السلامة المرتبطة بالمواد
    ├── attachments/                 # رفع وفحص وتقديم المرفقات المحلية للمواد والمصادر
    ├── search/                      # البحث العام (المنشور فقط) والبحث الإداري وتسجيل الكلمات الأكثر بحثًا
    ├── notifications/               # الإشعارات الداخلية للموثقين والمراجعين (In-App)
    ├── reports/                     # التقارير التشغيلية والإحصائيات الستة المعتمدة
    ├── audit/                       # خدمة التسجيل غير القابل للتعديل في AuditLog واستعراضه لمدير النظام
    └── backup/                      # تصدير النسخ الاحتياطية لقاعدة البيانات والمرفقات لمدير النظام
```

### محرك آلة الحالات المركزي (`ItemStateMachineService`)

يُحظر تعديل حقل `status` مباشرةً في أي Controller أو Service فرعي؛ تمر كافة التحولات عبر `ItemStateMachineService` الذي ينفذ داخل **`prisma.$transaction` واحدة**:
1. التحقق من صلاحية الدور لتنفيذ الانتقال المطلوب وفق جدول الانتقالات الـ 9 في `docs/SRS.md §4.2`.
2. التحقق من شروط الاكتمال (عند الانتقال إلى `IN_REVIEW`: وجود العنوان + التصنيف الرئيسي + الوصف + مصدر واحد على الأقل؛ وعند `NEEDS_REVISION` أو `REJECTED` أو `ARCHIVED`: وجود نص ملاحظات/سبب غير فارغ).
3. تحديث حالة المادة وتواريخ النشر/الأرشفة (وقفل تعديل الموثق أثناء `IN_REVIEW`).
4. إنشاء سجل في `Review` (لقرارات المراجع) وسجل في `ItemRevision` وسجل غير قابل للحذف في `AuditLog`، وإرسال إشعار داخلي في `Notification` للموثق.

---

## 3. معمارية قاعدة البيانات (`PostgreSQL 17` ERD)

يغطي المخطط كافة مجموعات البيانات `DR-001`..`DR-012` من `SRS` بالإضافة إلى 3 جداول تشغيلية مساندة لمتطلبات النسخة الأولى (`ItemRevision` لـ `FR-KNW-012`، و`Notification` لـ `FR-REV-009`، و`SearchLog` لـ `FR-RPT-005`):

```mermaid
erDiagram
  ROLES ||--o{ USERS : "assigns single role (BR-016)"
  USERS ||--o{ KNOWLEDGE_ITEMS : "creates (author)"
  CATEGORIES ||--o{ CATEGORIES : "parent / subcategory"
  CATEGORIES ||--o{ KNOWLEDGE_ITEMS : "classifies"
  KNOWLEDGE_ITEMS ||--o{ ITEM_SOURCES : "cites (>=1 on submit)"
  SOURCES ||--o{ ITEM_SOURCES : "referenced in"
  KNOWLEDGE_ITEMS ||--o{ REVIEWS : "undergoes review rounds"
  USERS ||--o{ REVIEWS : "decides as reviewer"
  KNOWLEDGE_ITEMS ||--o{ ITEM_REVISIONS : "tracks edit history"
  KNOWLEDGE_ITEMS ||--o{ WARNINGS : "carries safety warnings"
  USERS ||--o{ WARNINGS : "authors warning"
  KNOWLEDGE_ITEMS ||--o{ ATTACHMENTS : "attaches files"
  SOURCES ||--o{ ATTACHMENTS : "attaches source proof"
  KNOWLEDGE_ITEMS ||--o{ ITEM_KEYWORDS : "tagged with"
  KEYWORDS ||--o{ ITEM_KEYWORDS : "tags"
  USERS ||--o{ NOTIFICATIONS : "receives in-app"
  USERS ||--o{ AUDIT_LOGS : "recorded in immutable log"
```

### ضمانات سلامة البيانات (`Data Integrity Guarantees`)
- **عدم الحذف الفيزيائي للمستخدمين (`DR-INT-001`):** العلاقة بين `Users` وكل من `KnowledgeItems` و`Reviews` و`AuditLogs` مضبوطة على `onDelete: Restrict`؛ والتعطيل يتم عبر `isActive = false`.
- **حجب التعديل والحذف عن `AuditLogs` (`DR-INT-006`):** لا توفر طبقة البيانات في التطبيق أي دالة `update` أو `delete` على جدول `AuditLog`.
- **العزل الصارم للظهور العام (`NFR-SEC-004`, `BR-015`):** مسارات البحث والعرض العامة تثبّت شرط `WHERE status = 'PUBLISHED'` في طبقة المستودع (`Repository/Service`) قبل أي مرشح قادم من المستخدم.

---

## 4. مصفوفة الصلاحيات التفصيلية (`RBAC Matrix`)

| المورد / العملية | زائر عام | باحث / موثق | مراجع علمي | مختص صحي | مدير المحتوى | مدير النظام |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| تصفح وبحث المواد `PUBLISHED` فقط | نعم | نعم | نعم | نعم | نعم | نعم |
| إنشاء مادة (`DRAFT`) وتعديل مسوداته وما `NEEDS_REVISION` | لا | نعم (مواده) | لا | لا | نعم | لا |
| إرسال المادة إلى `IN_REVIEW` | لا | نعم (مواده) | لا | لا | نعم | لا |
| الاطلاع على طابور `IN_REVIEW` والمواد الداخلية | لا | مواده فقط | نعم | نعم | نعم | نعم |
| اتخاذ قرار المراجعة (`APPROVED` / `NEEDS_REVISION` / `REJECTED`) | لا | لا | **نعم** | لا | لا | لا |
| إضافة محاذير وتنبيهات سلامة (`Warnings`) | لا | عند الإعداد | **نعم** | **نعم** | نعم | لا |
| نشر المادة المعتمدة (`APPROVED` ← `PUBLISHED`) | لا | لا | لا | لا | **نعم** | لا |
| إعادة مادة منشورة للمراجعة لتعديلها جوهريًا | لا | لا | لا | لا | **نعم** | لا |
| أرشفة أو سحب عاجل (`ARCHIVED` + سبب) | لا | لا | لا | لا | **نعم** | **نعم** |
| إدارة وتنظيم المصادر والمرفقات | لا | لمواده | قراءة | قراءة | **نعم** | قراءة |
| إدارة التصنيفات الرئيسية والفرعية | لا | قراءة | قراءة | قراءة | قراءة | **نعم** |
| إدارة المستخدمين وتعيين الدور وتفعيل/تعطيل الحساب | لا | ملفه فقط | ملفه فقط | ملفه فقط | ملفه فقط | **نعم** |
| التقارير التشغيلية وإحصائيات المحتوى | لا | ملخص مواده | ملخص مراجعاته | لا | **نعم** | **نعم** |
| سجل التدقيق الكامل (`AuditLogs`) والنسخ الاحتياطي | لا | لا | لا | لا | لا | **نعم** |

---

## 5. خريطة نقاط النهاية البرمجية (`REST API v1 Contract`)

تعمل جميع المسارات تحت البادئة `/api/v1` وتُوثَّق تفاعليًا عبر `/api/docs` (`Swagger`):

- **المصادقة والحساب (`/api/v1/auth`):** `POST /login`، `POST /logout`، `GET /me`، `PATCH /me/profile`، `PATCH /me/password`.
- **البوابة العامة للزوار (`/api/v1/public`):**
  - `GET /public/items` (بحث وتصفية بترقيم صفحي على `PUBLISHED` حصراً + تسجيل مصطلح البحث في `SearchLog`).
  - `GET /public/items/:idOrSlug` (تفاصيل المادة المنشورة + مصادرها + محاذيرها + شارة التمييز التوثيقي، مع إخفاء البريد وملاحظات المراجعة الداخلية).
  - `GET /public/categories` (التصنيفات النشطة).
- **إدارة المواد ودورة الحالات (`/api/v1/items`):** `POST /items`، `GET /items` (حسب الدور)، `GET /items/:id`، `PATCH /items/:id`، `POST /items/:id/submit`، `GET /items/:id/revisions`.
- **المراجعة العلمية (`/api/v1/reviews`):** `GET /reviews/queue`، `POST /items/:id/reviews` (`decision`: `APPROVE` | `REQUEST_REVISION` | `REJECT` + `notes`).
- **النشر والأرشفة (`/api/v1/publishing`):** `POST /items/:id/publish`، `POST /items/:id/return-to-review`، `POST /items/:id/archive` (مع `reason` إلزامي).
- **المصادر والمحاذير والمرفقات:** `/api/v1/sources`، `/api/v1/items/:id/warnings`، `/api/v1/attachments/upload` (مع فحص `MIME` والحجم الأقصى وإقرار حقوق الرفع).
- **الإدارة والتقارير والتشغيل:** `/api/v1/users`، `/api/v1/categories`، `/api/v1/notifications`، `/api/v1/reports/*`، `/api/v1/audit-logs`، `/api/v1/backups`.

---

## 6. معمارية الواجهة الأمامية (`apps/web` — Next.js App Router RTL)

```text
apps/web/src/
├── app/
│   ├── layout.tsx                   # <html lang="ar" dir="rtl"> + خطوط IBM Plex Sans Arabic & Amiri + Providers
│   ├── (public)/                    # البوابة العامة (تفرض وجود SafetyCharterBar الثابت أعلى كل صفحة)
│   │   ├── page.tsx                 # الصفحة الرئيسية للأرشيف والبحث السريع والتصنيفات
│   │   ├── archive/page.tsx         # واجهة البحث المتقدم والتصفية (عنوان، كلمات، تصنيف، مصدر، منطقة)
│   │   └── archive/[id]/page.tsx    # صفحة تفاصيل المادة المنشورة + DocumentarySealBadge + المصادر + المحاذير
│   ├── (auth)/
│   │   └── login/page.tsx           # واجهة تسجيل الدخول الرسمية للمستخدمين المخولين
│   └── (dashboard)/                 # لوحة التحكم الموحدة المحمية بـ Middleware وRBAC
│       ├── layout.tsx               # الشريط الجانبي الكحلي المؤسسي + جرس الإشعارات الداخلية + مسار التنقل
│       ├── dashboard/page.tsx       # الملخص التشغيلي المخصص لدور المستخدم الحالي
│       ├── items/                   # قائمة المواد، إنشاء/تعديل مادة، ومؤشر LifecycleStepper
│       ├── review-queue/            # طابور المراجعة العلمية ونوافذ القرارات الثلاثة المحمية
│       ├── publishing/              # طابور النشر والأرشفة/السحب لمدير المحتوى
│       ├── sources/                 # مكتبة المصادر والمراجع والمرفقات
│       ├── warnings/                # إدارة المحاذير وتنبيهات السلامة
│       ├── categories/              # إدارة التصنيفات الرئيسية والفرعية
│       ├── users/                   # إدارة الحسابات والأدوار والتفعيل/التعطيل
│       ├── reports/                 # لوحة التقارير والإحصائيات الستة
│       └── settings/                # الإعدادات وسجل التدقيق AuditLogs والنسخ الاحتياطي
├── components/
│   ├── safety/                      # SafetyCharterBar, DocumentarySealBadge, WarningCallout
│   ├── workflow/                    # LifecycleStepper, StatusBadge, ReasonConfirmDialog
│   ├── ui/                          # مكونات shadcn/ui المضبوطة على DESIGN.md وRTL
│   └── icons/                       # RtlIcon ومغلفات @phosphor-icons/react
└── lib/                             # عميل API الموحد، حراس الجلسة، ومخططات التحقق المشتركة (Zod)
```
