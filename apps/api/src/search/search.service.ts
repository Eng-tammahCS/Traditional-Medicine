import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import {
  DOCUMENTARY_SEAL_TEXT_AR, normalizeArabicText, OFFICIAL_SAFETY_CHARTER_AR, PUBLIC_VISIBLE_STATUS,
} from '@traditional-medicine/shared';
import { pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { itemFilter, PublicSearchDto, PublicSourcesDto } from './item-filter';

const category = { id: true, slug: true, nameAr: true } as const;
const attachments = {
  where: { rightsConfirmed: true },
  select: { id: true, mimeType: true, sizeBytes: true },
} as const;
const card = {
  id: true, slug: true, title: true, region: true, description: true, publishedAt: true,
  isIncomplete: true, primaryCategory: { select: category }, subcategory: { select: category },
  warnings: { select: { severity: true, text: true }, orderBy: { severity: 'desc' } },
} satisfies Prisma.KnowledgeItemSelect;

const notices = {
  safetyCharter: OFFICIAL_SAFETY_CHARTER_AR,
  documentarySeal: DOCUMENTARY_SEAL_TEXT_AR,
};

@Injectable()
export class SearchService {
  constructor(private readonly db: PrismaService) {}

  async categories() {
    const published = { where: { status: PUBLIC_VISIBLE_STATUS } };
    const categories = await this.db.category.findMany({
      where: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true } }] },
      select: {
        ...category, description: true, parentId: true,
        _count: { select: { primaryItems: published, subcategoryItems: published } },
      },
      orderBy: [{ nameAr: 'asc' }, { id: 'asc' }],
    });
    return categories.map(({ _count, ...entry }) => ({
      ...entry, publishedCount: _count.primaryItems + _count.subcategoryItems,
    }));
  }

  async sources(query: PublicSourcesDto) {
    const { sourceType: type, page, pageSize, selected } = query;
    const where = { type, items: { some: { item: { status: PUBLIC_VISIBLE_STATUS } } } };
    const select = { id: true, title: true, type: true } as const;
    return this.db.$transaction(async tx => ({
      page, pageSize,
      items: await tx.source.findMany({
        where, select, ...pagination(query), orderBy: [{ normalizedTitle: 'asc' }, { id: 'asc' }],
      }),
      total: await tx.source.count({ where }),
      selected: selected ? await tx.source.findFirst({ where: { ...where, id: selected }, select }) : null,
    }), { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async find(query: PublicSearchDto) {
    const { page, pageSize } = query;
    const where: Prisma.KnowledgeItemWhereInput = {
      status: PUBLIC_VISIBLE_STATUS, AND: itemFilter(query),
    };
    const terms = new Set([query.q, query.keyword].map(t => normalizeArabicText(t ?? '')).filter(Boolean));
    const [rows, total] = await this.db.$transaction([
      this.db.knowledgeItem.findMany({
        where, select: { ...card, _count: { select: { sources: true } } }, ...pagination(query),
        orderBy: [
          query.sort === 'title' ? { normalizedTitle: 'asc' } : { publishedAt: query.sort === 'oldest' ? 'asc' : 'desc' },
          { id: 'asc' },
        ],
      }),
      this.db.knowledgeItem.count({ where }),
      ...(terms.size ? [this.db.searchLog.createMany({ data: [...terms].map(term => ({ term })) })] : []),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const items = rows.map(({ description, _count, ...item }) => ({
      ...item, sourceCount: _count.sources, summary: Array.from(description ?? '').slice(0, 240).join(''),
      hasAlert: item.isIncomplete || item.warnings.length > 0, documentarySeal: notices.documentarySeal,
    }));
    return { items, total, page, pageSize, ...notices };
  }

  async detail(id: string) {
    const item = await this.db.knowledgeItem.findFirst({
      where: {
        status: PUBLIC_VISIBLE_STATUS,
        OR: isUUID(id) ? [{ id }, { slug: id }] : [{ slug: id }],
      },
      select: {
        ...card, attachments,
        keywords: { select: { keyword: { select: { name: true } } } },
        sources: { select: { source: { select: {
          id: true, type: true, title: true, author: true, year: true, url: true, attachments,
        } } } },
      },
    });
    if (!item) throw new NotFoundException('لم يُعثر على مادة منشورة بهذا المعرّف.');
    return {
      ...item, sources: item.sources.map(link => link.source),
      keywords: item.keywords.map(link => link.keyword.name),
      hasAlert: item.isIncomplete || item.warnings.length > 0, ...notices,
    };
  }
}
