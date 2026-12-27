import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import type { Category } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean, IsOptional, IsString, IsUUID, Length, Matches, MaxLength, ValidateIf,
} from 'class-validator';
import { PageQueryDto, PageResult } from '../common/pagination';

export class CreateCategoryDto {
  @ApiProperty({ example: 'النباتات الطبية' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 150)
  nameAr: string;

  @ApiProperty({ example: 'medicinal-plants' })
  @IsString()
  @MaxLength(150)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, {
  skipNullProperties: false,
}) {}

export class CategoryQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class CategoryResponseDto implements Category {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'النباتات الطبية' }) nameAr: string;
  @ApiProperty({ example: 'medicinal-plants' }) slug: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'فارغ للتصنيف الرئيسي.' })
  parentId: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}

export class CategoryPageDto extends PageResult {
  @ApiProperty({ type: [CategoryResponseDto] }) items: CategoryResponseDto[];
}
