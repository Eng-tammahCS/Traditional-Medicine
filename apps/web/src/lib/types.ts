export {
  RoleCode,
  KnowledgeItemStatus,
  ReviewDecision,
  SourceType,
  WarningSeverity,
  ROLE_LABELS_AR,
  ITEM_STATUS_LABELS_AR,
  SOURCE_TYPE_LABELS_AR,
  WARNING_SEVERITY_LABELS_AR,
  normalizeArabicText,
} from '@traditional-medicine/shared'
export type Role =
  'SYSTEM_ADMIN' | 'CONTENT_MANAGER' | 'RESEARCHER' | 'SCIENTIFIC_REVIEWER' | 'HEALTH_SPECIALIST'
export type Status =
  'DRAFT' | 'IN_REVIEW' | 'NEEDS_REVISION' | 'APPROVED' | 'REJECTED' | 'PUBLISHED' | 'ARCHIVED'
export type SourceKind =
  'BOOK' | 'MANUSCRIPT' | 'DOCUMENTED_INTERVIEW' | 'STUDY' | 'FIELD_EXPERIENCE' | 'ELECTRONIC_REFERENCE'
export type Severity = 'INFO' | 'MODERATE' | 'HIGH' | 'CRITICAL'
export type User = {
  maxAttachmentBytes?: number
  id: string
  fullName: string
  email: string
  role: Role
  isActive: boolean
  createdAt: string
}
export type Category = {
  id: string
  nameAr: string
  slug: string
  description: string
  parentId: string | null
  isActive: boolean
}
export type Attachment = {
  id: string
  originalName: string
  mimeType: string
  sizeBytes: number
  url: string
}
export type Source = {
  updatedAt?: string
  canEdit?: boolean
  id: string
  type: SourceKind
  title: string
  author: string
  year: number | null
  url: string
  createdById: string
  attachments: Attachment[]
}
export type Warning = { id: string; text: string; severity: Severity; authorId: string; createdAt: string }
export type Revision = {
  id: string
  actorId: string
  actorName?: string
  createdAt: string
  note: string
  toStatus: Status
  fromStatus: Status | null
}
export type Item = {
  version?: number
  id: string
  title: string
  description: string
  region: string
  primaryCategoryId: string
  subcategoryId: string
  keywords: string[]
  sourceIds: string[]
  attachments: Attachment[]
  warnings: Warning[]
  revisions: Revision[]
  authorId: string
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  isIncomplete: boolean
  status: Status
}
export type Notice = {
  id: string
  userId: string
  itemId: string
  message: string
  createdAt: string
  readAt: string | null
}
export type Log = {
  id: string
  actorId: string
  actorName?: string
  action: string
  detail?: string
  entityId: string
  createdAt: string
}
export type Backup = { id: string; createdAt: string; attachmentCount: number; attachmentBytes?: number; databaseBytes: number }
export type Library = {
  people?: Record<string, string>
  users: User[]
  categories: Category[]
  sources: Source[]
  items: Item[]
  notifications: Notice[]
  logs: Log[]
  backups: Backup[]
  searches: string[]
}
