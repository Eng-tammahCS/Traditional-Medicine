import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { KnowledgeItem, Prisma } from '@prisma/client';
import { AuditAction, KnowledgeItemStatus as Status, ReviewDecision } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../common/access';
import { requireUnchanged } from '../common/concurrency';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { contentFields, hasItemChanges, syncItemLinks, validateClassification } from './item-content';
import { lockItem, recordRevision } from './item-history';
import type { UpdateItemDto } from './item.dto';
import {
  Command, isReviewed, planTransition, requireItemFields, requirePreparation, requireSubmissionData,
} from './workflow';

// Omission preserves the stored value, while explicit null clears the field.
function projectedContent(item: KnowledgeItem, edit: UpdateItemDto = {}) {
  const {
    title = item.title, description = item.description,
    primaryCategoryId = item.primaryCategoryId, subcategoryId = item.subcategoryId,
  } = edit;
  return { title, description, primaryCategoryId, subcategoryId };
}

@Injectable()
export class ItemStateMachineService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  change(id: string, actor: Actor, command: Command, expected?: string) {
    return this.db.$transaction(async tx => {
      const item = await lockItem(tx, id);
      return this.transition(tx, item, actor, command, expected);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  edit(id: string, actor: Actor, dto: UpdateItemDto, expected?: string) {
    const fields = Object.entries(dto).filter(([key, value]) => key !== 'reason' && value !== undefined)
      .map(([key]) => key);
    if (!fields.length) throw new BadRequestException('لم تُحدّد بيانات لتعديلها');

    return this.db.$transaction(async tx => {
      const item = await lockItem(tx, id);
      if (isReviewed(item.status)) {
        // Never save edited content under the previous approval, even momentarily.
        return this.transition(tx, item, actor, { kind: 'return', reason: dto.reason ?? '' }, expected, dto);
      }
      requirePreparation(item, actor);
      requireUnchanged(expected, item.version);
      const next = projectedContent(item, dto);
      if (item.status !== Status.DRAFT) requireItemFields(next);
      await validateClassification(tx, next);
      if (item.status === Status.NEEDS_REVISION && !await hasItemChanges(tx, item, dto)) return item;
      const changes = await syncItemLinks(tx, actor, id, dto);
      const updated = await tx.knowledgeItem.update({
        where: { id }, data: { ...contentFields(dto), version: { increment: 1 } },
      });
      await recordRevision(tx, updated, actor.id, dto.reason || 'تعديل بيانات المادة', item.status, changes);
      await this.audit.record(tx, actor.id, AuditAction.ITEM_UPDATED, 'KnowledgeItem', id, {
        fields, version: updated.version,
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private async transition(
    tx: Prisma.TransactionClient, current: KnowledgeItem, actor: Actor, command: Command,
    expected?: string, edit?: UpdateItemDto,
  ) {
    const { to, action, note, label } = planTransition(current, actor, command);
    requireUnchanged(expected, current.version);
    const { id, status: from } = current;
    if (from === Status.NEEDS_REVISION && command.kind === 'submit') {
      // Only a saved change within this review round qualifies, including a file, warning or linked source.
      const updated = await tx.itemRevision.findFirst({
        where: {
          itemId: id, fromStatus: from, toStatus: from,
          snapshot: { path: ['version'], equals: current.version },
        },
        select: { id: true },
      });
      if (!updated) throw new ConflictException('احفظ التعديلات المطلوبة قبل إعادة إرسال المادة للمراجعة.');
    }
    if (to === Status.PUBLISHED) {
      const review = await tx.review.findFirst({
        where: { itemId: id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { decision: true },
      });
      if (review?.decision !== ReviewDecision.APPROVE) {
        throw new ConflictException('يلزم تسجيل قرار اعتماد علمي قبل النشر');
      }
    }

    if (to === Status.IN_REVIEW || to === Status.APPROVED || to === Status.PUBLISHED) {
      const next = projectedContent(current, edit);
      const count = edit?.sourceIds?.length ?? await tx.itemSource.count({ where: { itemId: id } });
      requireSubmissionData(next, count);
      await validateClassification(tx, next);
    }
    const evidence: Record<string, string | string[]> = {};
    if (edit) Object.assign(evidence, await syncItemLinks(tx, actor, id, edit));
    const updated = await tx.knowledgeItem.update({
      where: { id },
      data: {
        ...(edit ? contentFields(edit) : {}),
        status: to,
        version: { increment: 1 },
        publishedAt: to === Status.PUBLISHED ? new Date() : null,
        archivedAt: to === Status.ARCHIVED ? new Date() : null,
        archiveReason: to === Status.ARCHIVED ? note : null,
      },
    });
    if (command.kind === 'review') {
      const review = await tx.review.create({
        data: { itemId: id, reviewerId: actor.id, decision: command.decision, notes: note },
        select: { id: true, reviewer: { select: { fullName: true } } },
      });
      evidence.reviewId = review.id;
      evidence.reviewerName = review.reviewer.fullName;
      evidence.decision = command.decision;
    }
    await recordRevision(tx, updated, actor.id, note || label, from, evidence);
    await this.audit.record(tx, actor.id, action, 'KnowledgeItem', id, {
      from, to, note, version: updated.version, ...evidence,
    });
    await this.notifications.notifyAuthor(tx, updated, label, note);
    return updated;
  }
}
