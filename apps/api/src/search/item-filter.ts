import { BadRequestException } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { normalizeArabicText, SourceType } from '@traditional-medicine/shared';
import { PageQueryDto } from '../common/pagination';

export class ItemFilterDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'بحث في العناوين والأوصاف والكلمات المفتاحية' })
  @IsOptional() @IsString() @Length(1, 200)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @Length(1, 100)
  keyword?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional() @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional() @IsUUID()
  subcategoryId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional() @IsUUID()
  sourceId?: string;

  @ApiPropertyOptional({ enum: SourceType })
  @IsOptional() @IsEnum(SourceType)
  sourceType?: SourceType;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @Length(1, 200)
  region?: string;

  @ApiPropertyOptional({ description: 'بداية فترة الإنشاء' })
  @IsOptional() @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'نهاية فترة الإنشاء' })
  @IsOptional() @IsDateString({ strict: true })
  to?: string;
}

export class PublicSearchDto extends ItemFilterDto {
  @ApiPropertyOptional({ enum: ['newest', 'oldest', 'title'], default: 'newest' })
  @IsOptional() @IsIn(['newest', 'oldest', 'title'])
  sort?: 'newest' | 'oldest' | 'title';
}

export class PublicSourcesDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: SourceType })
  @IsOptional() @IsEnum(SourceType)
  sourceType?: SourceType;

  @ApiPropertyOptional({ format: 'uuid', description: 'المصدر المختار حتى لو كان خارج الصفحة' })
  @IsOptional() @IsUUID()
  selected?: string;
}

function contains(value: string) {
  const term = normalizeArabicText(value);
  if (!term || term.includes('\0')) throw new BadRequestException('أدخل عبارة بحث صالحة.');
  // Treat SQL LIKE metacharacters as user text.
  return { contains: term.replace(/[\\%_]/g, '\\$&') };
}

export function itemFilter(query: ItemFilterDto): Prisma.KnowledgeItemWhereInput {
  const { categoryId, subcategoryId, sourceId, sourceType, keyword, region, q, from, to } = query;
  const and: Prisma.KnowledgeItemWhereInput[] = [];
  if (q) {
    const match = contains(q);
    and.push({ OR: [
      { normalizedTitle: match }, { normalizedDescription: match },
      { keywords: { some: { keyword: { normalizedName: match } } } },
    ] });
  }
  if (keyword) and.push({ keywords: { some: { keyword: { normalizedName: contains(keyword) } } } });
  if (categoryId) and.push({ OR: [{ primaryCategoryId: categoryId }, { subcategoryId: categoryId }] });
  if (subcategoryId) and.push({ subcategoryId });
  if (sourceId || sourceType) and.push({ sources: { some: { sourceId, source: { type: sourceType } } } });
  if (region) and.push({ normalizedRegion: contains(region) });
  if (from || to) {
    const gte = from ? new Date(from) : undefined;
    const lte = to ? new Date(to) : undefined;
    if (lte && to?.length === 10) lte.setUTCHours(23, 59, 59, 999);
    if ((gte && isNaN(+gte)) || (lte && isNaN(+lte)) || (gte && lte && gte > lte)) {
      throw new BadRequestException('فترة البحث غير صحيحة.');
    }
    and.push({ createdAt: { gte, lte } });
  }
  return { AND: and };
}
