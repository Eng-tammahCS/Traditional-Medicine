import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction } from '@traditional-medicine/shared';
import { pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { AuditQueryDto } from './audit-query.dto';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    tx: Prisma.TransactionClient,
    actorId: string,
    action: AuditAction,
    entityType: string,
    entityId: string,
    details?: Prisma.InputJsonValue,
  ) {
    return tx.auditLog.create({
      data: { actorId, action, entityType, entityId, details },
      select: { id: true },
    });
  }

  async list(query: AuditQueryDto) {
    const { page, pageSize, actorId, action, entityType, entityId } = query;
    const where = { actorId, action, entityType, entityId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        ...pagination(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { actor: { select: { fullName: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
}
