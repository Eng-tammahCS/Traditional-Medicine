import { BadRequestException } from '@nestjs/common';
import { KnowledgeItem, Prisma } from '@prisma/client';
import { normalizeArabicText } from '@traditional-medicine/shared';
import type { Actor } from '../common/access';
import { sourceAccess } from '../sources/source-access';
import type { UpdateItemDto } from './item.dto';

export function contentFields(dto: UpdateItemDto) {
  const { title, description, region, primaryCategoryId, subcategoryId, isIncomplete } = dto;
  if (title !== undefined && !normalizeArabicText(title)) {
    throw new BadRequestException('أدخل عنوانًا صالحًا للمادة');
  }
  return {
    title, description, region, primaryCategoryId, subcategoryId, isIncomplete,
    normalizedTitle: title === undefined ? undefined : normalizeArabicText(title),
    normalizedDescription: description === undefined ? undefined : normalizeArabicText(description ?? ''),
    normalizedRegion: region === undefined ? undefined : normalizeArabicText(region ?? ''),
  };
}

/** Saving the same form again must not count as addressing a request for revision. */
export async function hasItemChanges(tx: Prisma.TransactionClient, item: KnowledgeItem, dto: UpdateItemDto) {
  const fields = contentFields(dto);
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    const value = fields[key];
    if (value === undefined) continue;
    if (key === 'primaryCategoryId' || key === 'subcategoryId') {
      if ((fields[key]?.toLowerCase() ?? null) !== item[key]) return true;
    } else if (key === 'region') {
      if ((value || null) !== (item.region || null)) return true;
    } else if (value !== item[key]) return true;
  }
  if (dto.sourceIds !== undefined) {
    const ids = new Set(dto.sourceIds.map(id => id.toLowerCase()));
    const links = await tx.itemSource.findMany({ where: { itemId: item.id }, select: { sourceId: true } });
    if (links.length !== dto.sourceIds.length || links.some(link => !ids.has(link.sourceId))) return true;
  }
  if (dto.keywords !== undefined) {
    const names = new Set(dto.keywords.map(normalizeArabicText));
    const links = await tx.itemKeyword.findMany({
      where: { itemId: item.id }, select: { keyword: { select: { normalizedName: true } } },
    });
    if (links.length !== names.size || links.some(link => !names.has(link.keyword.normalizedName))) return true;
  }
  return false;
}

export async function validateClassification(
  tx: Prisma.TransactionClient,
  item: Partial<Pick<KnowledgeItem, 'primaryCategoryId' | 'subcategoryId'>>,
) {
  const { primaryCategoryId, subcategoryId } = item;
  if (!primaryCategoryId && !subcategoryId) return;
  if (!primaryCategoryId || !await tx.category.findFirst({
    where: {
      id: primaryCategoryId, parentId: null, isActive: true,
      ...(subcategoryId ? { children: { some: { id: subcategoryId, isActive: true } } } : {}),
    },
    select: { id: true },
  })) {
    throw new BadRequestException('اختر تصنيفًا رئيسيًا مفعّلًا وتصنيفًا فرعيًا مفعّلًا تابعًا له');
  }
}

/** Omitted lists stay intact. An explicit empty list clears all its links. */
export async function syncItemLinks(
  tx: Prisma.TransactionClient, actor: Actor, itemId: string,
  { sourceIds, keywords }: Pick<UpdateItemDto, 'sourceIds' | 'keywords'>,
) {
  const changes: Record<string, string[]> = {};
  if (sourceIds !== undefined) {
    const accessible = await tx.source.count({
      where: {
        id: { in: sourceIds },
        ...sourceAccess(actor),
      },
    });
    if (accessible !== sourceIds.length) {
      throw new BadRequestException('تتضمن القائمة مصدرًا غير متاح أو مكررًا');
    }
    await tx.itemSource.deleteMany({ where: { itemId } });
    if (sourceIds.length) {
      await tx.itemSource.createMany({ data: sourceIds.map(sourceId => ({ itemId, sourceId })) });
    }
    changes.sourceIds = sourceIds;
  }
  if (keywords !== undefined) {
    const unique = new Map(keywords.map(name => [normalizeArabicText(name), name.trim()]));
    if (unique.has('')) throw new BadRequestException('لا يمكن حفظ كلمة مفتاحية فارغة');
    await tx.itemKeyword.deleteMany({ where: { itemId } });
    if (unique.size) {
      const names = [...unique.keys()].sort();
      await tx.keyword.createMany({
        data: names.map(normalizedName => ({ normalizedName, name: unique.get(normalizedName)! })),
        skipDuplicates: true,
      });
      const links = await tx.keyword.findMany({
        where: { normalizedName: { in: names } }, select: { id: true },
      });
      await tx.itemKeyword.createMany({ data: links.map(link => ({ keywordId: link.id, itemId })) });
    }
    changes.keywords = [...unique.values()];
  }
  return changes;
}
