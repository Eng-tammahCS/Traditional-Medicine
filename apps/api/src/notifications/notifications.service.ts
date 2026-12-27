import { Injectable, NotFoundException } from '@nestjs/common';
import { KnowledgeItem, Prisma } from '@prisma/client';
import { PageQueryDto, pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly db: PrismaService) {}

  notifyAuthor(tx: Prisma.TransactionClient, item: KnowledgeItem, label: string, note: string | null) {
    const message = [`المادة «${item.title}» — ${label}`, note].filter(Boolean).join('\n');
    return tx.notification.create({ data: { userId: item.authorId, itemId: item.id, message } });
  }

  async list(userId: string, query: PageQueryDto) {
    const where = { userId };
    const [items, total, unread] = await this.db.$transaction([
      this.db.notification.findMany({
        where, ...pagination(query), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.db.notification.count({ where }),
      this.db.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, total, unread, page: query.page, pageSize: query.pageSize };
  }

  markAllRead(userId: string) {
    return this.db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  }

  async markRead(userId: string, id: string) {
    return this.db.$transaction(async tx => {
      await tx.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
      const result = await tx.notification.findFirst({ where: { id, userId } });
      if (!result) throw new NotFoundException('الإشعار غير موجود');
      return result;
    });
  }
}
