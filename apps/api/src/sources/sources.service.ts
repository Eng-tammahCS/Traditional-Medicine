import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction, normalizeArabicText } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import { Actor } from '../common/access';
import { pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { lockEditableSource, recordResourceChange, sourceAccess } from './source-access';
import { CreateSourceDto, SourceQueryDto, UpdateSourceDto } from './source.dto';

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
        where, ...pagination(query), orderBy: [{ normalizedTitle: 'asc' }, { id: 'asc' }],
      }),
      this.db.source.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: Actor, id: string) {
    const source = await this.db.source.findFirst({
      where: { id, ...sourceAccess(actor) },
      include: {
        attachments: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } },
      },
    });
    if (!source) throw new NotFoundException('المصدر غير موجود.');
    return source;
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

  update(actor: Actor, id: string, dto: UpdateSourceDto) {
    const fields = (Object.keys(dto) as (keyof UpdateSourceDto)[]).filter(key => dto[key] !== undefined);
    if (!fields.length) throw new BadRequestException('أدخل بيانات المصدر المطلوب تعديلها.');
    return this.db.$transaction(async tx => {
      const { items, source } = await lockEditableSource(tx, actor, id);
      if (fields.every(field => dto[field] === source[field])) return source;
      const updated = await tx.source.update({
        where: { id },
        data: { ...dto, normalizedTitle: dto.title ? normalizeArabicText(dto.title) : undefined },
      });
      await recordResourceChange(tx, items, actor.id, 'تعديل مصدر مرتبط', { sourceId: id, fields });
      await this.audit.record(tx, actor.id, AuditAction.SOURCE_UPDATED, 'Source', id, { fields });
      return updated;
    });
  }
}
