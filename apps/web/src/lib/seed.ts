import { INITIAL_HERITAGE_CATEGORIES } from '@traditional-medicine/shared'
import type { Category, Item, Library, Revision, Role, Source, SourceKind, Status, User } from './types'

const time = (day: number) => new Date(Date.UTC(2026, 9, 25 - day, 9)).toISOString()
const people: [string, string, Role][] = [
  ['admin', 'سلمى منصور', 'SYSTEM_ADMIN'],
  ['manager', 'أنس السالمي', 'CONTENT_MANAGER'],
  ['researcher', 'ليلى العطار', 'RESEARCHER'],
  ['reviewer', 'أحمد المدني', 'SCIENTIFIC_REVIEWER'],
  ['specialist', 'هند الرفاعي', 'HEALTH_SPECIALIST'],
]
const users: User[] = people.map(([id, fullName, role]) => ({
  id,
  fullName,
  role,
  email: id + '@example.test',
  isActive: true,
  createdAt: time(150),
}))
const categories: Category[] = INITIAL_HERITAGE_CATEGORIES.map((c) => ({
  ...c,
  id: c.slug,
  parentId: null,
  isActive: true,
}))
categories.push({
  id: 'aromatics',
  slug: 'aromatics',
  parentId: categories[0].id,
  nameAr: 'النباتات العطرية',
  description: 'نباتات ورد ذكر رائحتها وزراعتها في كتب النبات.',
  isActive: true,
})

const references: [SourceKind, string, string][] = [
  ['BOOK', 'الجامع لمفردات الأدوية والأغذية', 'ابن البيطار'],
  ['BOOK', 'كتاب الأغذية', 'إسحاق بن سليمان الإسرائيلي'],
  ['BOOK', 'القانون في الطب', 'ابن سينا'],
  ['MANUSCRIPT', 'فهرس مصور لنسخ كتب الطب العربية', 'فريق فهرسة المخطوطات'],
  ['DOCUMENTED_INTERVIEW', 'تدوين أدوات العطارة في أسواق دمشق', 'فريق التوثيق الشفهي'],
  ['FIELD_EXPERIENCE', 'بطاقات التعريف بالنبات في الأسواق القديمة', 'فريق المسح الميداني'],
  ['BOOK', 'مفاتيح العلوم', 'الخوارزمي'],
  ['STUDY', 'مصطلحات وصف النبات في الفهارس العربية', 'فريق دراسات التراث'],
]
const sources: Source[] = references.map(([type, title, author], i) => ({
  id: 's' + i,
  type,
  title,
  author,
  year: null,
  url: '',
  createdById: 'researcher',
  attachments: [],
}))
// Illustrative catalogue entries, not quotations or reproductions of historical documents.
const entries: [string, string, number, string, string[], Status?, string?][] = [
  [
    'الورد الدمشقي في كتب النبات',
    'دمشق',
    0,
    'تتعدد أسماء الورد في كتب النبات العربية وتختلف أوصافه باختلاف موطنه ولونه ورائحته. تجمع هذه البطاقة الألفاظ المرتبطة بالورد الدمشقي وتفصل بين اسم النبات والأسماء التي أُطلقت على مائه وعطره.\n\nتميّز الفهارس بين وصف الزهرة في الحقول ووصف المنتجات التي عُرفت في أسواق العطّارين. وتساعد المقارنة بين الأسماء على تتبع حركة المصطلح من كتب المفردات إلى المعاجم المتأخرة.',
    ['الورد الدمشقي', 'النباتات العطرية', 'الورد'],
  ],
  [
    'فنّ التذهيب في المخطوطات الطبية',
    'بغداد',
    3,
    'تكشف عناوين الأبواب والجداول المذهّبة عن أساليب النسّاخ في تنظيم المعارف. تتناول البطاقة الفواصل والزخارف التي تساعد القارئ على تمييز بداية الفصل عن الحواشي والنقول.',
    ['المخطوطات', 'التذهيب', 'النسخ'],
  ],
  [
    'الرمان في الموروث الغذائي العربي',
    'بلاد الشام',
    1,
    'يفرّق مؤلفو كتب الأغذية بين أصناف الرمان من خلال لون القشرة ومذاق الثمر. ويظهر اسم الرمان في سياقات متعددة منها وصف البساتين وفهارس الأغذية والمصطلحات المتداولة في الأسواق.',
    ['الرمان', 'الأغذية', 'البساتين'],
  ],
  [
    'الميرمية وأسماؤها المحلية',
    'فلسطين',
    0,
    'بطاقة لغوية ترصد اختلاف أسماء الميرمية بين القرى وكتب المفردات. تُقرأ الأسماء بصحبة وصف شكل الورق والزهرة، فقد يتكرر الاسم الشعبي لأكثر من نوع نباتي.',
    ['الميرمية', 'النباتات العطرية', 'الأسماء المحلية'],
  ],
  [
    'الماء وآداب السقاية في المدن العربية',
    'القاهرة',
    2,
    'تتبع هذه المادة المفردات التي أطلقت على الأواني والأسبلة وأماكن توزيع الماء. وتحفظ بعض التدوينات أسماء المهن التي تولّت السقاية والإشراف على نظافة الأوعية.',
    ['الماء', 'السقاية'],
  ],
  [
    'المِهراس في حوانيت العطّارين',
    'دمشق',
    4,
    'من أدوات العطار المهراس ومدقّه. يوثق هذا السجل الفروق بين نماذج الخشب والنحاس كما تَرِد في روايات الحرفيين، ويصف النقوش التي ميّزت بعض الورش.',
    ['العطارة', 'الأدوات'],
  ],
  [
    'التباس أسماء النباتات في الأسواق',
    'صنعاء',
    5,
    'ترصد هذه البطاقة اختلاف الدلالة المحلية للاسم النباتي الواحد وضرورة الفصل بين الاسم المتداول والتعيين العلمي في الفهرس.',
    ['تسمية', 'محاذير'],
  ],
  [
    'معنى المفردات في التأليف الطبي',
    'بغداد',
    6,
    'تستعمل كتب الطب العربية مصطلح المفردات في عناوين أبواب وفي أسماء مصنّفات كاملة. يجمع هذا المدخل أمثلة على تنظيم هذه المفردات بحسب الحروف والموضوعات.',
    ['المصطلحات', 'المفردات'],
  ],
  [
    'كيف تُفهرس رسوم النباتات القديمة؟',
    'تونس',
    7,
    'يعرض هذا السجل منهجًا لفهرسة الرسوم النباتية، من تسجيل رقم الورقة إلى التمييز بين خط الناسخ وتعليقات القراء اللاحقة.',
    ['الفهرسة', 'المخطوطات'],
  ],
  [
    'الزيتون في معاجم النبات',
    'بلاد الشام',
    0,
    'يحضر الزيتون في كتب اللغة والنبات. تميّز الأوصاف التراثية بين الشجرة والثمرة والمنتج، وتوثّق الأسماء التي عُرفت في مواسم القطاف.',
    ['الزيتون', 'المعاجم'],
  ],
  [
    'التمر في فهارس الأغذية',
    'الحجاز',
    1,
    'تتتبّع المادة أسماء التمر بحسب مراحل نضجه واختلاف موطنه، وتجمع صيغ الأسماء الواردة في كتب الأغذية.',
    ['التمر', 'النخيل'],
  ],
  [
    'الحواشي في نسخ القانون في الطب',
    'القاهرة',
    3,
    'توثيق مواضع الحواشي والتصحيحات والقيود التي كتبها القرّاء على أطراف الصفحات.',
    ['ابن سينا', 'القانون'],
    'IN_REVIEW',
  ],
  [
    'أسماء الزعفران في كتب المفردات',
    'الأندلس',
    0,
    'مقارنة بين عدة صيغ لاسم الزعفران في فهارس كتب المفردات.',
    ['الزعفران'],
    'NEEDS_REVISION',
    'يرجى توثيق اسم النسخة ورقم الورقة التي تضم وصف الزعفران.',
  ],
  [
    'الأواني النحاسية في الصيدليات القديمة',
    'دمشق',
    4,
    'وصف لأشكال الأواني النحاسية في روايات الحرفيين.',
    ['الأواني'],
    'APPROVED',
  ],
  [
    'تدوين أسماء الأعشاب المحلية',
    'اليمن',
    5,
    'مسودة لرصد اختلاف التسميات بين الأسواق.',
    ['الأعشاب'],
    'DRAFT',
  ],
  [
    'نسبة مخطوط مجهول المؤلف',
    'القاهرة',
    3,
    'بطاقة أولية لفحص اسم المؤلف في صفحة العنوان.',
    ['مخطوط'],
    'REJECTED',
    'لم تثبت نسبة المخطوط إلى مؤلفه في المراجع المتاحة.',
  ],
  [
    'نسخ فهرس النباتات',
    'تونس',
    7,
    'فهرس قديم أُعد لمراجعة ترتيب المداخل.',
    ['الفهرس'],
    'ARCHIVED',
    'حلّت محل هذه البطاقة نسخة مصححة.',
  ],
  [
    'سجل أسماء الريحان',
    'صنعاء',
    0,
    'مقارنة أسماء الريحان في نصوص المعاجم ودفاتر الأسواق.',
    ['الريحان'],
    'IN_REVIEW',
  ],
]
const items: Item[] = entries.map(
  ([title, region, index, description, keywords, status = 'PUBLISHED', note], i) => {
    const id = 'record-' + (i + 1)
    const revisions: Revision[] = []
    function step(toStatus: Status, actorId: string, days: number, reason: string) {
      revisions.unshift({
        id: id + '-' + days,
        actorId,
        actorName: users.find((user) => user.id === actorId)?.fullName,
        toStatus,
        fromStatus: revisions[0]?.toStatus ?? null,
        createdAt: time(i + days),
        note: reason,
      })
    }
    step('DRAFT', 'researcher', 9, 'إنشاء مسودة')
    if (status !== 'DRAFT') step('IN_REVIEW', 'researcher', 7, 'إرسال للمراجعة العلمية')
    if (status === 'REJECTED' || status === 'NEEDS_REVISION') step(status, 'reviewer', 4, note!)
    if (['APPROVED', 'PUBLISHED', 'ARCHIVED'].includes(status))
      step('APPROVED', 'reviewer', 3, 'اكتملت مراجعة المادة ومصادرها.')
    if (status === 'PUBLISHED' || status === 'ARCHIVED')
      step('PUBLISHED', 'manager', 1, 'نشر المادة في الأرشيف')
    if (status === 'ARCHIVED') step('ARCHIVED', 'manager', 0, note!)
    return {
      id,
      title,
      region,
      description,
      keywords,
      status,
      revisions,
      primaryCategoryId: categories[index].id,
      subcategoryId: [0, 3].includes(i) ? 'aromatics' : '',
      sourceIds: ['s' + index],
      authorId: 'researcher',
      attachments: [],
      createdAt: time(i + 9),
      updatedAt: revisions[0].createdAt,
      publishedAt: status === 'PUBLISHED' ? time(i + 1) : null,
      isIncomplete: i === 6,
      warnings: [0, 3, 6, 11].includes(i)
        ? [
            {
              id: 'w' + i,
              text: 'قد تختلف دلالة الأسماء التراثية بين المناطق. لا تعتمد على الوصف التاريخي وحده للتعرّف على النبات أو استخدامه.',
              severity: 'MODERATE',
              authorId: 'specialist',
              createdAt: time(i + 5),
            },
          ]
        : [],
    }
  },
)
export function initialLibrary(): Library {
  return {
    users,
    items,
    sources,
    categories,
    backups: [],
    notifications: items
      .filter((x) => ['NEEDS_REVISION', 'APPROVED', 'REJECTED'].includes(x.status))
      .map((item) => ({
        id: 'n' + item.id,
        userId: item.authorId,
        itemId: item.id,
        message: item.title + ' — ' + item.revisions[0].note,
        createdAt: item.updatedAt,
        readAt: null,
      })),
    logs: items
      .flatMap((item) =>
        item.revisions.map((r) => ({
          id: r.id,
          action: r.note,
          actorId: r.actorId,
          actorName: r.actorName,
          createdAt: r.createdAt,
          entityId: item.id,
        })),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    searches: [
      'الورد',
      'الرمان',
      'الورد',
      'المخطوطات',
      'التمر',
      'الورد',
      'الرمان',
      'الميرمية',
      'التمر',
      'المخطوطات',
      'الورد',
      'الزيتون',
    ],
  }
}
