import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { KnowledgeItem, Prisma, Source } from '@prisma/client';
import { PUBLIC_VISIBLE_STATUS, RoleCode } from '@traditional-medicine/shared';
import { Actor } from '../common/access';
import { recordRevision } from '../knowledge-items/item-history';
import { requirePreparation, visibleTo } from '../knowledge-items/workflow';

// Source edits and new source attachments share a single, strictly increasing validator.
export function nextSourceUpdate(source: Source) {
  return new Date(Math.max(Date.now(), source.updatedAt.getTime() + 1));
}

export function sourceAccess(actor: Actor): Prisma.SourceWhereInput {
  if (actor.role === RoleCode.SYSTEM_ADMIN || actor.role === RoleCode.CONTENT_MANAGER) return {};
  const linked = { items: { some: { item: visibleTo(actor) } } };
  if (actor.role !== RoleCode.RESEARCHER) return linked;
  return {
    OR: [
      { createdById: actor.id },
      linked,
      { items: { some: { item: { status: PUBLIC_VISIBLE_STATUS } } } },
    ],
  };
}

// Serialize new references via the source FK, then lock all affected items in stable order.
// The workflow locks the same item rows when submitting, reviewing and publishing.
export async function lockEditableSource(tx: Prisma.TransactionClient, actor: Actor, id: string) {
  const [source] = await tx.$queryRaw<Source[]>`
    SELECT * FROM "Source" WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!source) throw new NotFoundException('المصدر غير موجود.');
  if (actor.role !== RoleCode.CONTENT_MANAGER &&
      !(actor.role === RoleCode.RESEARCHER && actor.id === source.createdById)) {
    throw new ForbiddenException('لا تملك صلاحية تعديل هذا المصدر.');
  }
  const items = await tx.$queryRaw<KnowledgeItem[]>`
    SELECT k.* FROM "KnowledgeItem" k JOIN "ItemSource" s ON s."itemId" = k.id
    WHERE s."sourceId" = ${id}::uuid ORDER BY k.id FOR UPDATE OF k
  `;
  for (const item of items) requirePreparation(item, actor);
  return { items, source };
}

export async function recordResourceChange(
  tx: Prisma.TransactionClient,
  items: KnowledgeItem[],
  actorId: string,
  note: string,
  change: Prisma.InputJsonObject,
) {
  for (const item of items) {
    const updated = await tx.knowledgeItem.update({
      where: { id: item.id }, data: { version: { increment: 1 } },
    });
    await recordRevision(tx, updated, actorId, note, item.status, change);
  }
}
