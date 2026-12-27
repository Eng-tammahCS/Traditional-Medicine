import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AttachmentTargetType, AuditAction, PUBLIC_VISIBLE_STATUS } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import type { Actor } from '../common/access';
import { requireUnchanged } from '../common/concurrency';
import { lockItem } from '../knowledge-items/item-history';
import { requirePreparation, visibleTo } from '../knowledge-items/workflow';
import { PrismaService } from '../prisma/prisma.service';
import { lockEditableSource, nextSourceUpdate, recordResourceChange, sourceAccess } from '../sources/source-access';
import { AttachmentUploadDto } from './attachment.dto';
import { openFile, removeFile, saveFile, validateFile } from './attachment-file';

@Injectable()
export class AttachmentsService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  async upload(actor: Actor, dto: AttachmentUploadDto, file: Express.Multer.File, expected?: string) {
    if (dto.rightsConfirmed !== 'true') throw new BadRequestException('يلزم إقرار حقوق الرفع.');
    const metadata = validateFile(file);
    let storageKey: string | undefined;
    try {
      return await this.db.$transaction(async tx => {
        const { targetId, targetType } = dto;
        const onItem = targetType === AttachmentTargetType.KNOWLEDGE_ITEM;
        const linked = onItem ? null : await lockEditableSource(tx, actor, targetId);
        const items = linked?.items ?? [await lockItem(tx, targetId)];
        if (linked) {
          requireUnchanged(expected, linked.source.updatedAt);
          await tx.source.update({
            where: { id: targetId }, data: { updatedAt: nextSourceUpdate(linked.source) },
          });
        } else {
          requirePreparation(items[0], actor);
          requireUnchanged(expected, items[0].version);
        }

        storageKey = await saveFile(file.buffer);
        const attachment = await tx.attachment.create({
          data: {
            ...metadata, storageKey, rightsConfirmed: true, uploadedById: actor.id,
            ...(onItem ? { itemId: targetId } : { sourceId: targetId }),
          },
          select: {
            id: true, originalName: true, mimeType: true, sizeBytes: true,
            createdAt: true, itemId: true, sourceId: true, rightsConfirmed: true,
          },
        });
        await recordResourceChange(tx, items, actor.id, 'إضافة مرفق', {
          attachmentId: attachment.id, targetId, targetType,
        });
        await this.audit.record(tx, actor.id, AuditAction.ATTACHMENT_UPLOADED, 'Attachment', attachment.id, {
          targetId, targetType, rightsConfirmed: true, sizeBytes: metadata.sizeBytes, mimeType: metadata.mimeType,
        });
        return attachment;
      });
    } catch (error) {
      // A failed audit, revision, or transaction commit must not leave the uploaded file behind.
      if (storageKey) await removeFile(storageKey);
      throw error;
    }
  }

  download(actor: Actor, id: string) {
    return this.findFile(id, {
      OR: [
        { itemId: { not: null }, item: visibleTo(actor) },
        { sourceId: { not: null }, source: sourceAccess(actor) },
      ],
    });
  }

  publicDownload(id: string) {
    const published = { status: PUBLIC_VISIBLE_STATUS };
    return this.findFile(id, {
      OR: [
        { sourceId: null, item: published },
        { itemId: null, source: { items: { some: { item: published } } } },
      ],
    });
  }

  private async findFile(id: string, access: Prisma.AttachmentWhereInput) {
    const row = await this.db.attachment.findFirst({
      where: { id, rightsConfirmed: true, ...access },
      select: { mimeType: true, sizeBytes: true, storageKey: true },
    });
    if (!row) throw new NotFoundException('المرفق غير موجود.');
    return openFile(row);
  }
}
