import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../common/access';
import { PageQueryDto, pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { itemFilter } from '../search/item-filter';
import { contentFields, syncItemLinks, validateClassification } from './item-content';
import { recordRevision } from './item-history';
import { CreateItemDto, ItemQueryDto } from './item.dto';
import { visibleTo } from './workflow';

const identity = { select: { id: true, fullName: true } } as const;
const attachments = {
  select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true },
} as const;
const summary = {
  author: identity,
  primaryCategory: true,
  subcategory: true,
  _count: { select: { sources: true, warnings: true, attachments: true } },
} as const;
const listRow = {
  ...summary,
  keywords: { select: { keyword: { select: { name: true } } } },
  warnings: { include: { author: identity }, orderBy: { createdAt: 'desc' } },
  sources: { select: { sourceId: true } },
} satisfies Prisma.KnowledgeItemInclude;
const detail = {
  ...listRow,
  keywords: { include: { keyword: true } },
  reviews: { include: { reviewer: identity }, orderBy: { createdAt: 'desc' } },
  sources: { include: { source: { include: { attachments } } } },
  attachments,
} satisfies Prisma.KnowledgeItemInclude;

@Injectable()
export class KnowledgeItemsService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  create(actor: Actor, dto: CreateItemDto) {
    return this.db.$transaction(async tx => {
      await validateClassification(tx, dto);
      const item = await tx.knowledgeItem.create({
        data: { ...contentFields(dto), title: dto.title, authorId: actor.id },
      });
      const changes = await syncItemLinks(tx, actor, item.id, dto);
      await recordRevision(tx, item, actor.id, 'إنشاء المسودة', null, changes);
      await this.audit.record(tx, actor.id, AuditAction.ITEM_CREATED, 'KnowledgeItem', item.id, {
        version: item.version, status: item.status,
      });
      return item;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async list(actor: Actor, query: ItemQueryDto) {
    const where = { AND: [visibleTo(actor), { status: query.status }, itemFilter(query)] };
    const [items, total] = await this.db.$transaction([
      this.db.knowledgeItem.findMany({
        where, ...pagination(query), orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], include: listRow,
      }),
      this.db.knowledgeItem.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: Actor, id: string) {
    const item = await this.db.knowledgeItem.findFirst({ where: { id, ...visibleTo(actor) }, include: detail });
    if (!item) throw new NotFoundException('المادة غير متاحة');
    return item;
  }

  async warnings(actor: Actor, id: string) {
    const item = await this.db.knowledgeItem.findFirst({
      where: { id, ...visibleTo(actor) }, select: { warnings: detail.warnings },
    });
    if (!item) throw new NotFoundException('المادة غير متاحة');
    return item.warnings;
  }

  async revisions(actor: Actor, id: string, query: PageQueryDto) {
    const where = { id, ...visibleTo(actor) };
    const item = await this.db.knowledgeItem.findFirst({
      where,
      select: {
        revisions: {
          ...pagination(query), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { actor: identity },
        },
        _count: { select: { revisions: true } },
      },
    });
    if (!item) throw new NotFoundException('المادة غير متاحة');
    return { items: item.revisions, total: item._count.revisions, page: query.page, pageSize: query.pageSize };
  }
}
