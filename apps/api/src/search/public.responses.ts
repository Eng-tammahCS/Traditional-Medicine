import { ApiProperty } from '@nestjs/swagger';
import { SourceType, WarningSeverity } from '@traditional-medicine/shared';
import { PageResult } from '../common/pagination';

class PublicCategoryRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() nameAr: string;
}

export class PublicCategory extends PublicCategoryRef {
  @ApiProperty({ type: 'integer', minimum: 0 }) publishedCount: number;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) parentId: string | null;
}

class PublicWarning {
  @ApiProperty({ enum: WarningSeverity }) severity: WarningSeverity;
  @ApiProperty() text: string;
}

class PublicAttachment {
  @ApiProperty({ format: 'uuid', description: 'يُستخدم في GET /public/attachments/{id}' }) id: string;
  @ApiProperty() mimeType: string;
  @ApiProperty() sizeBytes: number;
}

class PublicSourceChoice {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: SourceType }) type: SourceType;
  @ApiProperty() title: string;
}

export class PublicSourcePage extends PageResult {
  @ApiProperty({ type: [PublicSourceChoice] }) items: PublicSourceChoice[];
  @ApiProperty({ type: PublicSourceChoice, nullable: true }) selected: PublicSourceChoice | null;
}

class PublicSource extends PublicSourceChoice {
  @ApiProperty({ type: String, nullable: true }) author: string | null;
  @ApiProperty({ type: Number, nullable: true }) year: number | null;
  @ApiProperty({ type: String, nullable: true, format: 'uri' }) url: string | null;
  @ApiProperty({ type: [PublicAttachment] }) attachments: PublicAttachment[];
}

class PublishedRecord {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) region: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) publishedAt: string;
  @ApiProperty() isIncomplete: boolean;
  @ApiProperty() hasAlert: boolean;
  @ApiProperty() documentarySeal: string;
  @ApiProperty() primaryCategory: PublicCategoryRef;
  @ApiProperty({ type: PublicCategoryRef, nullable: true }) subcategory: PublicCategoryRef | null;
  @ApiProperty({ type: [PublicWarning] }) warnings: PublicWarning[];
}

class PublicSearchCard extends PublishedRecord {
  @ApiProperty({ type: 'integer', minimum: 0 }) sourceCount: number;
  @ApiProperty({ maxLength: 240 }) summary: string;
}

export class PublicSearchPage extends PageResult {
  @ApiProperty({ type: [PublicSearchCard] }) items: PublicSearchCard[];
  @ApiProperty() safetyCharter: string;
  @ApiProperty() documentarySeal: string;
}

export class PublicItemDetail extends PublishedRecord {
  @ApiProperty() description: string;
  @ApiProperty() safetyCharter: string;
  @ApiProperty({ type: [String] }) keywords: string[];
  @ApiProperty({ type: [PublicAttachment] }) attachments: PublicAttachment[];
  @ApiProperty({ type: [PublicSource] }) sources: PublicSource[];
}
