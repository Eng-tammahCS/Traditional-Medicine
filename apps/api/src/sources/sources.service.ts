import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction, normalizeArabicText, RoleCode } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import { Actor } from '../common/access';
import { requireUnchanged } from '../common/concurrency';
import { pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { lockEditableSource, nextSourceUpdate, recordResourceChange, sourceAccess } from './source-access';
import { CreateSourceDto, SourceQueryDto, UpdateSourceDto } from './source.dto';

function sourceDetails(actor: Actor) {
  const locked: Prisma.KnowledgeItemWhereInput = {
    OR: [
      { status: { notIn: ['DRAFT', 'NEEDS_REVISION'] } },
      ...(actor.role === RoleCode.RESEARCHER ? [{ authorId: { not: actor.id } }] : []),
    ],
  };
  return {
    attachments: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } },
    _count: { select: { items: { where: { item: locked } } } },
  } satisfies Prisma.SourceInclude;
}

// A researcher may not have read access to every linked item. Never return their IDs or counts.
function withPermission(actor: Actor, row: Prisma.SourceGetPayload<{ include: ReturnType<typeof sourceDetails> }>) {
  const { _count, ...source } = row;
  const owner = actor.role === RoleCode.RESEARCHER && actor.id === source.createdById;
  return { ...source, canEdit: _count.items === 0 && (owner || actor.role === RoleCode.CONTENT_MANAGER) };
}

@Injectable()
export class SourcesService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  async list(actor: Actor, query: SourceQueryDto) {
    const where: Prisma.SourceWhereInput = {
      ...sourceAccess(actor),
      type: query.type,
      normalizedTitle: query.q ? { contains: normalizeArabicText(query.q) } : undefined,
    };
    const [items, total] = await this.db.$transaction([
      this.db.source.findMany({
        include: sourceDetails(actor),
        where, ...pagination(query), orderBy: [{ normalizedTitle: 'asc' }, { id: 'asc' }],
      }),
      this.db.source.count({ where }),
    ]);
    return { items: items.map(row => withPermission(actor, row)), total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: Actor, id: string) {
    const source = await this.db.source.findFirst({
      where: { id, ...sourceAccess(actor) },
      include: sourceDetails(actor),
    });
    if (!source) throw new NotFoundException('المصدر غير موجود.');
    return withPermission(actor, source);
  }

  create(actor: Actor, dto: CreateSourceDto) {
    return this.db.$transaction(async tx => {
      const source = await tx.source.create({
        data: { ...dto, createdById: actor.id, normalizedTitle: normalizeArabicText(dto.title) },
      });
      await this.audit.record(tx, actor.id, AuditAction.SOURCE_CREATED, 'Source', source.id);
      return source;
    });
  }

  update(actor: Actor, id: string, dto: UpdateSourceDto, expected?: string) {
    const fields = (Object.keys(dto) as (keyof UpdateSourceDto)[]).filter(key => dto[key] !== undefined);
    if (!fields.length) throw new BadRequestException('أدخل بيانات المصدر المطلوب تعديلها.');
    return this.db.$transaction(async tx => {
      const { items, source } = await lockEditableSource(tx, actor, id);
      requireUnchanged(expected, source.updatedAt);
      if (fields.every(field => dto[field] === source[field])) return source;
      const updated = await tx.source.update({
        where: { id },
        data: {
          ...dto, normalizedTitle: dto.title ? normalizeArabicText(dto.title) : undefined,
          updatedAt: nextSourceUpdate(source),
        },
      });
      await recordResourceChange(tx, items, actor.id, 'تعديل مصدر مرتبط', { sourceId: id, fields });
      await this.audit.record(tx, actor.id, AuditAction.SOURCE_UPDATED, 'Source', id, { fields });
      return updated;
    });
  }
}
