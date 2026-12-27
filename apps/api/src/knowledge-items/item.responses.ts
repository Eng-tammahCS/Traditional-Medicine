import { ApiProperty } from '@nestjs/swagger';
import { KnowledgeItemStatus, ReviewDecision, SourceType, WarningSeverity } from '@traditional-medicine/shared';
import { PageResult } from '../common/pagination';

const uuid = { type: String, format: 'uuid' };
const nullableUuid = { ...uuid, nullable: true };
const nullableText = { type: String, nullable: true };
const nullableDate = { type: Date, nullable: true };

class ItemPerson {
  @ApiProperty(uuid) id: string;
  @ApiProperty() fullName: string;
}

class ItemCategory {
  @ApiProperty(uuid) id: string;
  @ApiProperty() nameAr: string;
  @ApiProperty() slug: string;
  @ApiProperty(nullableText) description: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty(nullableUuid) parentId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class ItemResult {
  @ApiProperty(uuid) id: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty(nullableText) description: string | null;
  @ApiProperty(nullableText) region: string | null;
  @ApiProperty() normalizedTitle: string;
  @ApiProperty() normalizedDescription: string;
  @ApiProperty() normalizedRegion: string;
  @ApiProperty({ description: 'علامة عدم اكتمال المعلومات التوثيقية' }) isIncomplete: boolean;
  @ApiProperty({ enum: KnowledgeItemStatus }) status: KnowledgeItemStatus;
  @ApiProperty(uuid) authorId: string;
  @ApiProperty(nullableUuid) primaryCategoryId: string | null;
  @ApiProperty(nullableUuid) subcategoryId: string | null;
  @ApiProperty({ type: 'integer', minimum: 1 }) version: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty(nullableDate) publishedAt: Date | null;
  @ApiProperty(nullableDate) archivedAt: Date | null;
  @ApiProperty(nullableText) archiveReason: string | null;
}

class ItemCounts {
  @ApiProperty({ type: 'integer' }) sources: number;
  @ApiProperty({ type: 'integer' }) warnings: number;
  @ApiProperty({ type: 'integer' }) attachments: number;
}

class ItemSummary extends ItemResult {
  @ApiProperty() author: ItemPerson;
  @ApiProperty({ type: ItemCategory, nullable: true }) primaryCategory: ItemCategory | null;
  @ApiProperty({ type: ItemCategory, nullable: true }) subcategory: ItemCategory | null;
  @ApiProperty() _count: ItemCounts;
}

export class WarningResult {
  @ApiProperty(uuid) id: string;
  @ApiProperty(uuid) itemId: string;
  @ApiProperty(uuid) authorId: string;
  @ApiProperty() text: string;
  @ApiProperty({ enum: WarningSeverity }) severity: WarningSeverity;
  @ApiProperty() createdAt: Date;
}

export class ItemWarning extends WarningResult {
  @ApiProperty() author: ItemPerson;
}

class SourceRef {
  @ApiProperty(uuid) sourceId: string;
}

class KeywordName {
  @ApiProperty() name: string;
}

class KeywordRef {
  @ApiProperty() keyword: KeywordName;
}

class ItemListRow extends ItemSummary {
  @ApiProperty({ type: [KeywordRef] }) keywords: KeywordRef[];
  @ApiProperty({ type: [ItemWarning] }) warnings: ItemWarning[];
  @ApiProperty({ type: [SourceRef] }) sources: SourceRef[];
}

export class ItemPage extends PageResult {
  @ApiProperty({ type: [ItemListRow] }) items: ItemListRow[];
}

class ItemReview {
  @ApiProperty(uuid) id: string;
  @ApiProperty(uuid) itemId: string;
  @ApiProperty(uuid) reviewerId: string;
  @ApiProperty() reviewer: ItemPerson;
  @ApiProperty({ enum: ReviewDecision }) decision: ReviewDecision;
  @ApiProperty(nullableText) notes: string | null;
  @ApiProperty() createdAt: Date;
}

class ItemAttachment {
  @ApiProperty(uuid) id: string;
  @ApiProperty() originalName: string;
  @ApiProperty() mimeType: string;
  @ApiProperty({ type: 'integer' }) sizeBytes: number;
  @ApiProperty() createdAt: Date;
}

class ItemSource {
  @ApiProperty(uuid) id: string;
  @ApiProperty({ enum: SourceType }) type: SourceType;
  @ApiProperty() title: string;
  @ApiProperty() normalizedTitle: string;
  @ApiProperty(nullableText) author: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) year: number | null;
  @ApiProperty(nullableText) url: string | null;
  @ApiProperty(uuid) createdById: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: [ItemAttachment] }) attachments: ItemAttachment[];
}

class ItemSourceLink {
  @ApiProperty(uuid) itemId: string;
  @ApiProperty(uuid) sourceId: string;
  @ApiProperty() source: ItemSource;
}

class ItemKeyword {
  @ApiProperty(uuid) id: string;
  @ApiProperty() name: string;
  @ApiProperty() normalizedName: string;
}

class ItemKeywordLink {
  @ApiProperty(uuid) itemId: string;
  @ApiProperty(uuid) keywordId: string;
  @ApiProperty() keyword: ItemKeyword;
}

export class ItemDetails extends ItemSummary {
  @ApiProperty({ type: [ItemKeywordLink] }) keywords: ItemKeywordLink[];
  @ApiProperty({ type: [ItemWarning] }) warnings: ItemWarning[];
  @ApiProperty({ type: [ItemReview] }) reviews: ItemReview[];
  @ApiProperty({ type: [ItemSourceLink] }) sources: ItemSourceLink[];
  @ApiProperty({ type: [ItemAttachment] }) attachments: ItemAttachment[];
}

class ItemRevision {
  @ApiProperty(uuid) id: string;
  @ApiProperty(uuid) itemId: string;
  @ApiProperty(uuid) actorId: string;
  @ApiProperty() actor: ItemPerson;
  @ApiProperty({ enum: KnowledgeItemStatus, nullable: true }) fromStatus: KnowledgeItemStatus | null;
  @ApiProperty({ enum: KnowledgeItemStatus }) toStatus: KnowledgeItemStatus;
  @ApiProperty(nullableText) note: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true, description: 'بيانات النسخة والتغييرات المسجلة' })
  snapshot: Record<string, unknown> | null;
  @ApiProperty() createdAt: Date;
}

export class ItemRevisionPage extends PageResult {
  @ApiProperty({ type: [ItemRevision] }) items: ItemRevision[];
}
