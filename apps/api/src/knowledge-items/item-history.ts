import { NotFoundException } from '@nestjs/common';
import { KnowledgeItem, Prisma } from '@prisma/client';

/** Serialize content changes, review decisions and file writes for the same item. */
export async function lockItem(tx: Prisma.TransactionClient, id: string): Promise<KnowledgeItem> {
  const [item] = await tx.$queryRaw<KnowledgeItem[]>`
    SELECT * FROM "KnowledgeItem" WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!item) throw new NotFoundException('المادة غير موجودة');
  return item;
}

export async function recordRevision(
  tx: Prisma.TransactionClient,
  item: KnowledgeItem,
  actorId: string,
  note: string,
  fromStatus: KnowledgeItem['status'] | null = item.status,
  change: Prisma.InputJsonObject = {},
): Promise<void> {
  const { id, status, version, title, description, region, primaryCategoryId, subcategoryId, isIncomplete } = item;
  await tx.itemRevision.create({
    data: {
      itemId: id, actorId, note, fromStatus, toStatus: status,
      snapshot: {
        version, title, description, region, primaryCategoryId, subcategoryId, isIncomplete, ...change,
      },
    },
  });
}
