/**
 * العقود والتعدادات الحاكمة المشتركة للنسخة الأولى (v1) — منصة الطب الأصيل
 * المرجع الحاكم: docs/SRS.md (AM-SRS-001 v1.0) و docs/ARCHITECTURE.md
 */

export enum RoleCode {
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
  CONTENT_MANAGER = 'CONTENT_MANAGER',
  RESEARCHER = 'RESEARCHER',
  SCIENTIFIC_REVIEWER = 'SCIENTIFIC_REVIEWER',
  HEALTH_SPECIALIST = 'HEALTH_SPECIALIST',
  VISITOR = 'VISITOR',
}

export const ROLE_LABELS_AR: Record<RoleCode, string> = {
  [RoleCode.SYSTEM_ADMIN]: 'مدير النظام',
  [RoleCode.CONTENT_MANAGER]: 'مدير المحتوى',
  [RoleCode.RESEARCHER]: 'باحث أو موثق',
  [RoleCode.SCIENTIFIC_REVIEWER]: 'مراجع علمي',
  [RoleCode.HEALTH_SPECIALIST]: 'مختص صحي',
  [RoleCode.VISITOR]: 'زائر',
};

// الزائر يتصفح المحتوى المنشور دون حساب أو جلسة دخول.
export const ACCOUNT_ROLE_CODES = [
  RoleCode.SYSTEM_ADMIN,
  RoleCode.CONTENT_MANAGER,
  RoleCode.RESEARCHER,
  RoleCode.SCIENTIFIC_REVIEWER,
  RoleCode.HEALTH_SPECIALIST,
] as const;

export type AccountRoleCode = (typeof ACCOUNT_ROLE_CODES)[number];

export function isAccountRoleCode(value: unknown): value is AccountRoleCode {
  return ACCOUNT_ROLE_CODES.some(code => code === value);
}

export enum KnowledgeItemStatus {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  NEEDS_REVISION = 'NEEDS_REVISION',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export const ITEM_STATUS_LABELS_AR: Record<KnowledgeItemStatus, string> = {
  [KnowledgeItemStatus.DRAFT]: 'مسودة',
  [KnowledgeItemStatus.IN_REVIEW]: 'قيد المراجعة',
  [KnowledgeItemStatus.NEEDS_REVISION]: 'يحتاج تعديل',
  [KnowledgeItemStatus.APPROVED]: 'معتمد',
  [KnowledgeItemStatus.REJECTED]: 'مرفوض',
  [KnowledgeItemStatus.PUBLISHED]: 'منشور',
  [KnowledgeItemStatus.ARCHIVED]: 'مؤرشف',
};

/** الحالة الوحيدة المسموح بظهورها للزوار وفي البحث العام (BR-015) */
export const PUBLIC_VISIBLE_STATUS = KnowledgeItemStatus.PUBLISHED as const;

export enum SourceType {
  BOOK = 'BOOK',
  MANUSCRIPT = 'MANUSCRIPT',
  DOCUMENTED_INTERVIEW = 'DOCUMENTED_INTERVIEW',
  STUDY = 'STUDY',
  FIELD_EXPERIENCE = 'FIELD_EXPERIENCE',
  ELECTRONIC_REFERENCE = 'ELECTRONIC_REFERENCE',
}

export const SOURCE_TYPE_LABELS_AR: Record<SourceType, string> = {
  [SourceType.BOOK]: 'كتاب',
  [SourceType.MANUSCRIPT]: 'مخطوط',
  [SourceType.DOCUMENTED_INTERVIEW]: 'مقابلة موثقة',
  [SourceType.STUDY]: 'دراسة',
  [SourceType.FIELD_EXPERIENCE]: 'خبرة ميدانية',
  [SourceType.ELECTRONIC_REFERENCE]: 'مرجع إلكتروني',
};

export enum ReviewDecision {
  APPROVE = 'APPROVE',
  REQUEST_REVISION = 'REQUEST_REVISION',
  REJECT = 'REJECT',
}

export const REVIEW_DECISION_LABELS_AR: Record<ReviewDecision, string> = {
  [ReviewDecision.APPROVE]: 'اعتماد علمي',
  [ReviewDecision.REQUEST_REVISION]: 'طلب تعديل',
  [ReviewDecision.REJECT]: 'رفض المادة',
};

export enum WarningSeverity {
  INFO = 'INFO',
  MODERATE = 'MODERATE',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export const WARNING_SEVERITY_LABELS_AR: Record<WarningSeverity, string> = {
  [WarningSeverity.INFO]: 'تنبيه معرفي عام',
  [WarningSeverity.MODERATE]: 'محذور متوسط',
  [WarningSeverity.HIGH]: 'محذور عالي الأهمية',
  [WarningSeverity.CRITICAL]: 'تحذير سلامة حرج',
};

export enum AttachmentTargetType {
  KNOWLEDGE_ITEM = 'KNOWLEDGE_ITEM',
  SOURCE = 'SOURCE',
}

export enum AuditAction {
  AUTH_LOGIN = 'AUTH_LOGIN',
  AUTH_LOGOUT = 'AUTH_LOGOUT',
  USER_CREATED = 'USER_CREATED',
  USER_UPDATED = 'USER_UPDATED',
  USER_STATUS_CHANGED = 'USER_STATUS_CHANGED',
  USER_PASSWORD_CHANGED = 'USER_PASSWORD_CHANGED',
  CATEGORY_CREATED = 'CATEGORY_CREATED',
  CATEGORY_UPDATED = 'CATEGORY_UPDATED',
  SOURCE_CREATED = 'SOURCE_CREATED',
  SOURCE_UPDATED = 'SOURCE_UPDATED',
  ITEM_CREATED = 'ITEM_CREATED',
  ITEM_UPDATED = 'ITEM_UPDATED',
  ITEM_SUBMITTED = 'ITEM_SUBMITTED',
  ITEM_REVIEW_DECIDED = 'ITEM_REVIEW_DECIDED',
  ITEM_PUBLISHED = 'ITEM_PUBLISHED',
  ITEM_RETURNED_TO_REVIEW = 'ITEM_RETURNED_TO_REVIEW',
  ITEM_ARCHIVED = 'ITEM_ARCHIVED',
  WARNING_ADDED = 'WARNING_ADDED',
  ATTACHMENT_UPLOADED = 'ATTACHMENT_UPLOADED',
  BACKUP_EXPORTED = 'BACKUP_EXPORTED',
}

export interface StateTransitionRule {
  from: KnowledgeItemStatus;
  to: KnowledgeItemStatus;
  allowedRoles: readonly RoleCode[];
  requiresNotesOrReason: boolean;
}

/** جدول الانتقالات المعتمدة رسميًا في docs/SRS.md §4.2 */
export const AUTHORIZED_STATE_TRANSITIONS: readonly StateTransitionRule[] = [
  {
    from: KnowledgeItemStatus.DRAFT,
    to: KnowledgeItemStatus.IN_REVIEW,
    allowedRoles: [RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER],
    requiresNotesOrReason: false,
  },
  {
    from: KnowledgeItemStatus.IN_REVIEW,
    to: KnowledgeItemStatus.NEEDS_REVISION,
    allowedRoles: [RoleCode.SCIENTIFIC_REVIEWER],
    requiresNotesOrReason: true,
  },
  {
    from: KnowledgeItemStatus.NEEDS_REVISION,
    to: KnowledgeItemStatus.IN_REVIEW,
    allowedRoles: [RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER],
    requiresNotesOrReason: false,
  },
  {
    from: KnowledgeItemStatus.IN_REVIEW,
    to: KnowledgeItemStatus.APPROVED,
    allowedRoles: [RoleCode.SCIENTIFIC_REVIEWER],
    requiresNotesOrReason: false,
  },
  {
    from: KnowledgeItemStatus.IN_REVIEW,
    to: KnowledgeItemStatus.REJECTED,
    allowedRoles: [RoleCode.SCIENTIFIC_REVIEWER],
    requiresNotesOrReason: true,
  },
  {
    from: KnowledgeItemStatus.APPROVED,
    to: KnowledgeItemStatus.PUBLISHED,
    allowedRoles: [RoleCode.CONTENT_MANAGER],
    requiresNotesOrReason: false,
  },
  {
    from: KnowledgeItemStatus.APPROVED,
    to: KnowledgeItemStatus.IN_REVIEW,
    allowedRoles: [RoleCode.CONTENT_MANAGER],
    requiresNotesOrReason: true,
  },
  {
    from: KnowledgeItemStatus.PUBLISHED,
    to: KnowledgeItemStatus.IN_REVIEW,
    allowedRoles: [RoleCode.CONTENT_MANAGER],
    requiresNotesOrReason: true,
  },
  {
    from: KnowledgeItemStatus.APPROVED,
    to: KnowledgeItemStatus.ARCHIVED,
    allowedRoles: [RoleCode.CONTENT_MANAGER, RoleCode.SYSTEM_ADMIN],
    requiresNotesOrReason: true,
  },
  {
    from: KnowledgeItemStatus.PUBLISHED,
    to: KnowledgeItemStatus.ARCHIVED,
    allowedRoles: [RoleCode.CONTENT_MANAGER, RoleCode.SYSTEM_ADMIN],
    requiresNotesOrReason: true,
  },
] as const;

export function findStateTransitionRule(
  from: KnowledgeItemStatus,
  to: KnowledgeItemStatus,
): StateTransitionRule | undefined {
  return AUTHORIZED_STATE_TRANSITIONS.find(
    (rule) => rule.from === from && rule.to === to,
  );
}

export const INITIAL_HERITAGE_CATEGORIES = [
  {
    slug: 'medicinal-plants',
    nameAr: 'النباتات الطبية',
    description: 'توثيق النباتات والأعشاب المذكورة في المصادر التراثية العربية كمعلومات معرفية فقط.',
  },
  {
    slug: 'traditional-healthy-foods',
    nameAr: 'الأغذية التراثية الصحية',
    description: 'توثيق الأغذية والأشربة التراثية وسياقاتها الثقافية والتاريخية.',
  },
  {
    slug: 'preventive-health-habits',
    nameAr: 'العادات الصحية الوقائية',
    description: 'الممارسات والعادات الوقائية الموثقة في التراث العربي.',
  },
  {
    slug: 'arabic-medical-manuscripts',
    nameAr: 'المخطوطات والمراجع الطبية العربية',
    description: 'دراسات وتوثيقات متعلقة بأمهات الكتب والمخطوطات الطبية العربية.',
  },
  {
    slug: 'documented-expert-experiences',
    nameAr: 'خبرات موثقة من مختصين',
    description: 'توثيق الخبرات الميدانية والمقابلات الموثقة وفق ضوابط المنصة.',
  },
  {
    slug: 'safety-warnings-and-precautions',
    nameAr: 'محاذير وتنبيهات السلامة',
    description: 'مواد توثيقية تبرز المحاذير والتداخلات ومخاطر الاستخدام الخاطئ.',
  },
  {
    slug: 'classical-arabic-medical-terms',
    nameAr: 'مصطلحات الطب العربي القديم',
    description: 'شرح وتوثيق المصطلحات والمفاهيم الواردة في المؤلفات الطبية القديمة.',
  },
  {
    slug: 'modern-studies-on-heritage',
    nameAr: 'الدراسات والمراجعات الحديثة المرتبطة بالموروث',
    description: 'توثيق الأبحاث الأكاديمية الحديثة التي تناولت عناصر من الموروث الطبي.',
  },
] as const;

export const OFFICIAL_SAFETY_CHARTER_AR =
  'محتوى المنصة لأغراض التوثيق وحفظ الموروث المعرفي فقط — لا يُعد تشخيصًا طبيًا ولا وصفة علاجية ولا بديلًا عن استشارة الطبيب أو المختص الصحي.' as const;

export const DOCUMENTARY_SEAL_TEXT_AR =
  'مادة توثيقية للمعرفة التاريخية فقط — ليست تشخيصًا طبيًا ولا وصفة علاجية.' as const;

/**
 * تطبيع النص العربي لأغراض البحث والكلمات المفتاحية:
 * إزالة التشكيل والتطويل وتوحيد الهمزات والتاء المربوطة/الهاء والألف المقصورة.
 */
export function normalizeArabicText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}
