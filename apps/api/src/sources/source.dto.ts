import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import type { Source } from '@prisma/client';
import { SourceType } from '@traditional-medicine/shared';
import { Transform } from 'class-transformer';
import {
  IsEnum, IsInt, IsOptional, IsString, IsUrl, Length, Matches, Max, MaxLength, Min,
} from 'class-validator';
import { AttachmentMetadataDto } from '../attachments/attachment.dto';
import { PageQueryDto, PageResult } from '../common/pagination';

export class CreateSourceDto {
  @ApiProperty({ enum: SourceType })
  @IsEnum(SourceType)
  type: SourceType;

  @ApiProperty({ example: 'فهرس المخطوطات' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 300)
  @Matches(/[^\s\p{C}\p{M}\u0640]/u)
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  author?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1, maximum: 9999 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  year?: number | null;

  @ApiPropertyOptional({ type: String, format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, disallow_auth: true })
  @MaxLength(2048)
  url?: string | null;
}

export class UpdateSourceDto extends PartialType(CreateSourceDto, {
  skipNullProperties: false,
}) {}

export class SourceQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: SourceType })
  @IsOptional()
  @IsEnum(SourceType)
  type?: SourceType;

  @ApiPropertyOptional({ description: 'بحث في عنوان المصدر' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;
}

export class SourceResponseDto implements Source {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: SourceType }) type: SourceType;
  @ApiProperty({ example: 'فهرس المخطوطات' }) title: string;
  @ApiProperty({ description: 'صيغة العنوان المستخدمة في البحث.' }) normalizedTitle: string;
  @ApiProperty({ type: String, nullable: true }) author: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) year: number | null;
  @ApiProperty({ type: String, format: 'uri', nullable: true }) url: string | null;
  @ApiProperty({ format: 'uuid' }) createdById: string;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}

export class SourceDetailsDto extends SourceResponseDto {
  @ApiProperty() canEdit: boolean;
  @ApiProperty({ type: [AttachmentMetadataDto] }) attachments: AttachmentMetadataDto[];
}

export class SourcePageDto extends PageResult {
  @ApiProperty({ type: [SourceDetailsDto] }) items: SourceDetailsDto[];
}
