import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsOptional, IsString,
  IsUUID, Length, Matches, MaxLength, ValidateIf,
} from 'class-validator';
import { KnowledgeItemStatus, ReviewDecision, WarningSeverity } from '@traditional-medicine/shared';
import { ItemFilterDto } from '../search/item-filter';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
const visibleText = /[^\s\p{C}\p{M}\u0640]/u;
const supplied = (_: unknown, value: unknown) => value !== undefined;

export class ItemQueryDto extends ItemFilterDto {
  @ApiPropertyOptional({ enum: KnowledgeItemStatus })
  @IsOptional()
  @IsEnum(KnowledgeItemStatus)
  status?: KnowledgeItemStatus;
}

export class CreateItemDto {
  @ApiProperty({ minLength: 1, maxLength: 300, description: 'عنوان المادة، مطلوب حتى عند حفظ المسودة' })
  @Transform(trim)
  @IsString()
  @Length(1, 300)
  @Matches(visibleText)
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 50000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50000)
  description?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 200 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  region?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  primaryCategoryId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  subcategoryId?: string | null;

  @ApiPropertyOptional({ type: [String], description: 'معرّفات المصادر. يستبدل إرسال القائمة جميع الروابط السابقة.' })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  sourceIds?: string[];

  @ApiPropertyOptional({ type: [String], maxItems: 50 })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @Matches(visibleText, { each: true })
  @MaxLength(100, { each: true })
  keywords?: string[];

  @ApiPropertyOptional({ type: Boolean })
  @ValidateIf(supplied)
  @IsBoolean()
  isIncomplete?: boolean;
}

export class UpdateItemDto extends PartialType(CreateItemDto, { skipNullProperties: false }) {
  @ApiPropertyOptional({ description: 'سبب التعديل، إلزامي عند تعديل المعتمد أو المنشور' })
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  @Matches(visibleText)
  reason?: string;
}

export class ReviewDto {
  @ApiProperty({ enum: ReviewDecision, description: 'الاعتماد إقرار بالمراجعة العلمية والتحقق من السلامة' })
  @IsEnum(ReviewDecision)
  decision: ReviewDecision;

  @ApiPropertyOptional({ description: 'ملاحظات المراجع، إلزامية للرفض أو طلب التعديل' })
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

export class ReasonDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  @Matches(visibleText)
  reason: string;
}

export class WarningDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  @Matches(visibleText)
  text: string;

  @ApiProperty({ enum: WarningSeverity })
  @IsEnum(WarningSeverity)
  severity: WarningSeverity;
}

export class CompletenessDto {
  @ApiProperty()
  @IsBoolean()
  isIncomplete: boolean;
}
