# نشر منصة الطب الأصيل على خادم Linux

[العودة إلى المشروع](../README.md) · [التجربة المحلية](./RUNBOOK.md) · [النسخ والاستعادة](../apps/api/README.md#النسخ-الاحتياطي-والاستعادة)

يفترض هذا المثال خادمًا يستخدم `systemd` وNginx، واسم نطاق يخصّك مع شهادة HTTPS تتجدد تلقائيًا. استبدل `archive.example.org` بنطاقك في كل المواضع. يستقبل Next.js طلبات المتصفح، ويتصل محليًا بخادم NestJS. اجعل منفذي التطبيق وقاعدة البيانات متاحين داخليًا فقط.

## ١. جهّز إصدارًا مستقلًا

استخدم Node.js 24 وpnpm 11.10.0 وقاعدة PostgreSQL 17 مخصّصة بترميز UTF-8. ثبّت `pg_trgm` في القاعدة أو امنح حساب الترحيل صلاحية إنشائه. جهّز حسابات نظام منفصلة للبناء `tm-build` والخادم `tm-api` والواجهة `tm-web`. امنح الخدمتين حق قراءة الإصدار واجعل الكتابة للمجلدات المحددة أدناه.

ضع نسخة نظيفة من ملفات المستودع داخل مجلد إصدار جديد مثل `/srv/Traditional-Medicine/releases/v1`. تجنّب نسخ ملفات `.env` و`node_modules` و`storage/.local` من جهاز التطوير. شغّل الأوامر بحساب البناء مع اعتماديات التطوير اللازمة للمترجم وPrisma.

```bash
cd /srv/Traditional-Medicine/releases/v1
pnpm install --frozen-lockfile
pnpm db:generate
NEXT_PUBLIC_DATA_MODE=live pnpm build
```

من حساب إدارة الخادم، أنشئ مجلدَي التخزين **مرة واحدة** وخصّص ذاكرة الصور المؤقتة لكل إصدار. يفترض المثال وجود مجموعة باسم كل حساب.

```bash
sudo install -d -m 700 /etc/traditional-medicine
sudo install -d -m 700 -o tm-api -g tm-api /srv/Traditional-Medicine/shared/{uploads,backups}
sudo install -d -m 750 -o tm-web -g tm-web /srv/Traditional-Medicine/releases/v1/apps/web/.next/cache/images
```

## ٢. افصل إعدادات الخادم والواجهة

احفظ الملفات التالية بملكية `root` وصلاحية `0600`. أدخل القيم الفارغة في محرّر آمن. لا تضع بيانات SSH أو كلمة المالك في ملفات التشغيل الدائمة. يوضّح [قالب البيئة](../.env.example) أسماء المتغيرات.

**ملف الخادم** `/etc/traditional-medicine/api.env`

```dotenv
NODE_ENV=production
API_HOST=127.0.0.1
API_PORT=4000
API_PREFIX=api/v1
CORS_ORIGIN=https://archive.example.org
DATABASE_URL=
JWT_SECRET=
JWT_EXPIRES_IN=8h
PG_BIN_DIR=/usr/lib/postgresql/17/bin
STORAGE_UPLOADS_DIR=/srv/Traditional-Medicine/shared/uploads
STORAGE_BACKUPS_DIR=/srv/Traditional-Medicine/shared/backups
MAX_ATTACHMENT_SIZE_MB=15
SEED_DEMO=false
APP_ARGS=dist/main.js
```

استخدم رابط PostgreSQL بحساب التشغيل واسم القاعدة و`?schema=public`، ورمّز الأحرف الخاصة في بيانات الاتصال بترميز URL. ولّد سرًا عشوائيًا مستقلًا لا يقل عن 32 بايت لـ`JWT_SECRET`. طابق `PG_BIN_DIR` مع مسار المجلد الذي يحتوي على `pg_dump` لديك.

**ملف الواجهة** `/etc/traditional-medicine/web.env`

```dotenv
NODE_ENV=production
NEXT_PUBLIC_DATA_MODE=live
WEB_ORIGIN=https://archive.example.org
API_INTERNAL_URL=http://127.0.0.1:4000/api/v1
APP_ARGS=node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
```

يجب أن يتطابق `WEB_ORIGIN` و`CORS_ORIGIN` مع أصل المتصفح بما فيه البروتوكول والمنفذ، دون شرطة مائلة أخيرة. تحقّق من هذا التطابق إذا أرجعت طلبات الكتابة `403`.

## ٣. طبّق الترحيلات وأنشئ المالك

أنشئ ملف `/etc/traditional-medicine/migrate.env` وفيه `DATABASE_URL` لحساب الترحيل على **القاعدة نفسها**. راجع وجهة الاتصال قبل تنفيذ الأوامر. شغّل الترحيل والتهيئة من مجلد الخادم باستخدام نسخة Node المثبّتة على مستوى النظام.

```bash
cd /srv/Traditional-Medicine/releases/v1/apps/api
sudo systemd-run --wait --pipe --collect --uid=tm-build \
  -p WorkingDirectory="$PWD" -p EnvironmentFile=/etc/traditional-medicine/migrate.env \
  "$(command -v node)" node_modules/prisma/build/index.js migrate deploy
```

امنح حساب تشغيل PostgreSQL حق استخدام المخطط وقراءة جداول النسخ الاحتياطي وكتابة بيانات التطبيق، وراجع الصلاحيات بعد كل ترحيل. حافظ على قيود سجل التدقيق والمراجعات.

**في قاعدة جديدة فقط** أنشئ ملفًا مؤقتًا `/run/traditional-medicine-seed.env` بصلاحية `0600`. املأ `SEED_ADMIN_EMAIL` ببريد المالك و`SEED_PASSWORD` بكلمة مرور فريدة من 12 حرفًا على الأقل وبحد أقصى 72 بايت.

```bash
cd /srv/Traditional-Medicine/releases/v1/apps/api
sudo systemd-run --wait --pipe --collect --uid=tm-api \
  -p WorkingDirectory="$PWD" -p EnvironmentFile=/etc/traditional-medicine/api.env \
  -p EnvironmentFile=/run/traditional-medicine-seed.env \
  "$(command -v node)" --import tsx prisma/seed.ts
```

أزل ملف التهيئة المؤقت فور الانتهاء. تنشئ [التهيئة](../apps/api/prisma/seed.ts) الأدوار والتصنيفات وحساب مدير النظام. يبقى الأرشيف فارغًا حتى نشر أول مادة. لا تعيد التهيئة تعيين كلمة مرور حساب قائم. يُرفض تفعيل الحسابات التجريبية في الإنتاج.

## ٤. شغّل الخدمتين

احفظ القالب في `/etc/systemd/system/traditional-medicine@.service`. طابق مسار Node مع ناتج `command -v node`. يستبدل systemd الرمز `%i` باسم التطبيق، ويقرأ وسيطات التشغيل من ملفه.

```ini
[Unit]
Description=Traditional Medicine %i
After=network.target

[Service]
User=tm-%i
WorkingDirectory=/srv/Traditional-Medicine/current/apps/%i
EnvironmentFile=/etc/traditional-medicine/%i.env
ExecStart=/usr/bin/node $APP_ARGS
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes
UMask=0077

[Install]
WantedBy=multi-user.target
```

أنشئ رابط الإصدار النشط في النشر الأول ثم اختبر مسار التصنيفات عبر الواجهة بعد جاهزية الخدمتين.

```bash
sudo ln -s /srv/Traditional-Medicine/releases/v1 /srv/Traditional-Medicine/current
sudo systemctl daemon-reload
sudo systemctl enable --now traditional-medicine@{api,web}.service
curl --retry 12 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:3000/api/v1/public/categories
```

## ٥. اربط النطاق واختبر الدخول

ضع المقطع التالي داخل سياق `http` في Nginx، وعدّل مسارات الشهادة والمفتاح. وجّه HTTP إلى HTTPS. تمرّ **جميع الطلبات** بما فيها `/api/v1` عبر Next.js لفحص الأصل والجلسات. لا تكشف Swagger أو ملفات التخزين للعموم.

```nginx
map $uri $login_client {
    default "";
    ~*^/api/v1/auth/login/?$ $binary_remote_addr;
}
limit_req_zone $login_client zone=tm_login:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=tm_site:10m rate=30r/s;
server {
    listen 443 ssl;
    server_name archive.example.org;
    ssl_certificate /etc/letsencrypt/live/archive.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/archive.example.org/privkey.pem;
    client_max_body_size 18m;
    limit_req_status 429;
    location / {
        limit_req zone=tm_login burst=4 nodelay;
        limit_req zone=tm_site burst=60 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 150s;
        proxy_cache off;
    }
}
```

اختبر الإعداد بـ`sudo nginx -t` قبل `sudo systemctl reload nginx`. افتح `/login` على نطاقك عبر HTTPS. تحقّق من إدارة الحسابات بصلاحية المالك، ثم سجّل الخروج وتأكد أن `/dashboard` يعيدك إلى الدخول وأن الزائر يرى المواد المنشورة فقط. أنشئ نسخة من الإعدادات وتحقق من وجود `database.dump` و`uploads` و`manifest.json`.

## التحديث والرجوع

1. احفظ نسخة من القاعدة والمرفقات خارج الخادم واختبر [استعادتها في بيئة منفصلة](../apps/api/README.md#النسخ-الاحتياطي-والاستعادة).
2. ابنِ الإصدار الجديد في مجلد مستقل وراجع ترحيلاته قبل `db:deploy`. أوقف الكتابة خلال الترحيلات التي تتطلب ذلك. لا تكرر تهيئة المالك.
3. بدّل رابط `current` إلى الإصدار الجديد وأعد تشغيل الخدمتين بـ`sudo systemctl restart traditional-medicine@{api,web}.service`. كرّر فحوص الدخول والقراءة.
4. عند الفشل، أعد الرابط السابق وشغّل الخدمتين إذا كان المخطط متوافقًا معه. إذا تغيّر المخطط بصورة غير متوافقة، أوقف الكتابة واعتمد خطة استعادة تراعي أي بيانات أُضيفت منذ النسخ.
