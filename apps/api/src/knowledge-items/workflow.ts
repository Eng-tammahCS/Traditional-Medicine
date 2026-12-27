import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { KnowledgeItem, Prisma } from '@prisma/client';
import {
  AuditAction, AUTHORIZED_STATE_TRANSITIONS, ITEM_STATUS_LABELS_AR,
  KnowledgeItemStatus as Status, normalizeArabicText, ReviewDecision, RoleCode,
} from '@traditional-medicine/shared';
import type { Actor } from '../common/access';

function hasText(value: string | null | undefined) {
  return /[^\s\p{C}\p{M}]/u.test(normalizeArabicText(value ?? ''));
}

export type Command =
  | { kind: 'submit' }
  | { kind: 'review'; decision: ReviewDecision; notes?: string }
  | { kind: 'publish' }
  | { kind: 'return'; reason: string }
  | { kind: 'archive'; reason: string };

const REVIEW_RESULTS: Record<ReviewDecision, Status> = {
  [ReviewDecision.APPROVE]: Status.APPROVED,
  [ReviewDecision.REJECT]: Status.REJECTED,
  [ReviewDecision.REQUEST_REVISION]: Status.NEEDS_REVISION,
};

const ACTIONS: Record<Command['kind'], AuditAction> = {
  submit: AuditAction.ITEM_SUBMITTED,
  review: AuditAction.ITEM_REVIEW_DECIDED,
  publish: AuditAction.ITEM_PUBLISHED,
  return: AuditAction.ITEM_RETURNED_TO_REVIEW,
  archive: AuditAction.ITEM_ARCHIVED,
};

type ItemAccess = Pick<KnowledgeItem, 'status' | 'authorId'>;

export function visibleTo(actor: Actor): Prisma.KnowledgeItemWhereInput {
  if (actor.role === RoleCode.RESEARCHER) return { authorId: actor.id };
  if (actor.role === RoleCode.SCIENTIFIC_REVIEWER || actor.role === RoleCode.HEALTH_SPECIALIST) {
    return { status: { not: Status.DRAFT } };
  }
  if (actor.role === RoleCode.SYSTEM_ADMIN || actor.role === RoleCode.CONTENT_MANAGER) return {};
  throw new ForbiddenException('لا تملك صلاحية الاطلاع على المواد الداخلية');
}

export function inPreparation(status: KnowledgeItem['status']) {
  return status === Status.DRAFT || status === Status.NEEDS_REVISION;
}

export function isReviewed(status: KnowledgeItem['status']) {
  return status === Status.APPROVED || status === Status.PUBLISHED;
}

export function requireWriter(item: ItemAccess, actor: Actor) {
  if (actor.role === RoleCode.CONTENT_MANAGER) return;
  if (actor.role !== RoleCode.RESEARCHER || item.authorId !== actor.id) {
    throw new ForbiddenException('لا تملك صلاحية تعديل هذه المادة');
  }
}

export function requirePreparation(item: ItemAccess, actor: Actor) {
  requireWriter(item, actor);
  if (!inPreparation(item.status)) {
    throw new ConflictException('يمكن تعديل المسودة أو المادة المعادة للتعديل فقط');
  }
}

export function requireSafetyAccess(item: ItemAccess, actor: Actor) {
  if (inPreparation(item.status)) return requireWriter(item, actor);
  if (item.status !== Status.IN_REVIEW) {
    throw new ConflictException('لا يمكن تغيير بيانات السلامة بعد انتهاء المراجعة');
  }
  if (![RoleCode.SCIENTIFIC_REVIEWER, RoleCode.HEALTH_SPECIALIST, RoleCode.CONTENT_MANAGER].includes(actor.role)) {
    throw new ForbiddenException('لا تملك صلاحية تعديل بيانات السلامة أثناء المراجعة');
  }
}

export function planTransition(item: ItemAccess, actor: Actor, command: Command) {
  let to: Status;
  switch (command.kind) {
    case 'submit':
      requirePreparation(item, actor);
      to = Status.IN_REVIEW;
      break;
    case 'return':
      // Submission and return both target IN_REVIEW, but authorize different operations.
      if (!isReviewed(item.status)) {
        throw new ConflictException('الإعادة للمراجعة متاحة للمادة المعتمدة أو المنشورة فقط');
      }
      to = Status.IN_REVIEW;
      break;
    case 'review':
      if (item.status !== Status.IN_REVIEW) throw new ConflictException('المادة ليست قيد المراجعة');
      if (actor.id === item.authorId) throw new ForbiddenException('لا يمكن للموثق مراجعة مادته بنفسه');
      to = REVIEW_RESULTS[command.decision];
      break;
    case 'publish':
      to = Status.PUBLISHED;
      break;
    case 'archive':
      to = Status.ARCHIVED;
  }

  const rule = AUTHORIZED_STATE_TRANSITIONS.find(r => r.from === item.status && r.to === to);
  if (!rule) throw new ConflictException('لا تسمح حالة المادة الحالية بهذا الإجراء');
  if (!rule.allowedRoles.includes(actor.role)) throw new ForbiddenException('الإجراء غير مسموح لهذا الدور');

  const memo = ('reason' in command ? command.reason : command.kind === 'review' ? command.notes : '')?.trim();
  if (rule.requiresNotesOrReason && !hasText(memo)) {
    throw new BadRequestException('يجب تسجيل الملاحظات أو سبب الإجراء');
  }
  return { to, action: ACTIONS[command.kind], note: memo || null, label: ITEM_STATUS_LABELS_AR[to] };
}

export function requireItemFields(
  item: Pick<KnowledgeItem, 'title' | 'description' | 'primaryCategoryId'>,
) {
  if (!hasText(item.title) || !hasText(item.description) || !item.primaryCategoryId) {
    throw new BadRequestException('يلزم عنوان ووصف وتصنيف رئيسي للمادة');
  }
}

export function requireSubmissionData(
  item: Pick<KnowledgeItem, 'title' | 'description' | 'primaryCategoryId'>,
  sourceCount: number,
) {
  requireItemFields(item);
  if (sourceCount < 1) throw new BadRequestException('يلزم ربط مصدر واحد على الأقل لإرسال المادة');
}
