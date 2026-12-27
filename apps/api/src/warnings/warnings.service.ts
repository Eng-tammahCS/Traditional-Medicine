import { Injectable } from '@nestjs/common';
import { AuditAction } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../common/access';
import { requireUnchanged } from '../common/concurrency';
import { lockItem, recordRevision } from '../knowledge-items/item-history';
import type { CompletenessDto, WarningDto } from '../knowledge-items/item.dto';
import { requireSafetyAccess } from '../knowledge-items/workflow';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WarningsService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  add(itemId: string, actor: Actor, dto: WarningDto, expected?: string) {
    return this.db.$transaction(async tx => {
      const item = await lockItem(tx, itemId);
      requireSafetyAccess(item, actor);
      requireUnchanged(expected, item.version);
      const warning = await tx.warning.create({
        data: { itemId, authorId: actor.id, text: dto.text, severity: dto.severity },
      });
      const updated = await tx.knowledgeItem.update({
        where: { id: itemId }, data: { version: { increment: 1 } },
      });
      const details = { warningId: warning.id, severity: warning.severity };
      await recordRevision(tx, updated, actor.id, 'إضافة محذور سلامة', item.status, details);
      await this.audit.record(tx, actor.id, AuditAction.WARNING_ADDED, 'KnowledgeItem', itemId, details);
      return warning;
    });
  }

  setIncomplete(itemId: string, actor: Actor, dto: CompletenessDto, expected?: string) {
    return this.db.$transaction(async tx => {
      const item = await lockItem(tx, itemId);
      requireSafetyAccess(item, actor);
      requireUnchanged(expected, item.version);
      const { isIncomplete } = dto;
      if (item.isIncomplete === isIncomplete) return item;
      const updated = await tx.knowledgeItem.update({
        where: { id: itemId }, data: { isIncomplete, version: { increment: 1 } },
      });
      await recordRevision(tx, updated, actor.id, 'تحديث علامة عدم اكتمال المعلومات');
      await this.audit.record(tx, actor.id, AuditAction.ITEM_UPDATED, 'KnowledgeItem', itemId, { isIncomplete });
      return updated;
    });
  }
}
