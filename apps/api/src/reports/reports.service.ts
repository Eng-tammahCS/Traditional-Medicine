import { Injectable } from '@nestjs/common';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor } from '../common/access';
import { pagination, PageQueryDto } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewQueryDto } from './review-query.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

  async categories() {
    const categories = await this.db.category.findMany({
      select: {
        id: true, nameAr: true, parentId: true,
        _count: { select: { primaryItems: true, subcategoryItems: true } },
      }, orderBy: [{ nameAr: 'asc' }, { id: 'asc' }],
    });
    return categories.map(({ _count, ...row }) => ({
      ...row, count: _count.primaryItems + _count.subcategoryItems,
    }));
  }

  async pending() {
    return { inReview: await this.db.knowledgeItem.count({ where: { status: 'IN_REVIEW' } }) };
  }

  async publication() {
    const rows = await this.db.knowledgeItem.groupBy({
      by: ['status'], where: { status: { in: ['APPROVED', 'PUBLISHED'] } }, _count: true,
    });
    const approved = rows.find(r => r.status === 'APPROVED')?._count ?? 0;
    const published = rows.find(r => r.status === 'PUBLISHED')?._count ?? 0;
    return { approved, published, total: approved + published };
  }

  async topCategories() {
    return (await this.categories()).filter(c => c.count > 0).sort((a, b) => b.count - a.count).slice(0, 10);
  }

  async terms(query: PageQueryDto) {
    const { page, pageSize } = query;
    const rows = await this.db.searchLog.groupBy({
      by: ['term'], _count: true, ...pagination(query), orderBy: [{ _count: { term: 'desc' } }, { term: 'asc' }],
    });
    const [result] = await this.db.$queryRaw<{ total: number }[]>`SELECT count(DISTINCT term)::int AS total FROM "SearchLog"`;
    return { items: rows.map(r => ({ term: r.term, count: r._count })), page, pageSize, total: result.total };
  }

  async activity(query: PageQueryDto) {
    const { page, pageSize } = query;
    const [users, total] = await this.db.$transaction([
      this.db.user.findMany({
        ...pagination(query), orderBy: { id: 'asc' },
        select: {
          id: true, fullName: true, role: { select: { code: true } },
          _count: { select: { auditLogs: true, reviews: true, items: true } },
        },
      }),
      this.db.user.count(),
    ]);
    return { items: users.map(({ _count, role, ...u }) => ({ ...u, role: role.code, ..._count })), total, page, pageSize };
  }

  async myReviews(reviewerId: string, query: ReviewQueryDto) {
    const { decision, page, pageSize } = query;
    const where = { reviewerId, decision };
    const [items, total] = await this.db.$transaction([
      this.db.review.findMany({
        where, ...pagination(query),
        select: { id: true, itemId: true, item: { select: { title: true } }, decision: true, createdAt: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.db.review.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  mine(actor: Actor) {
    if (actor.role === RoleCode.RESEARCHER) {
      return this.db.knowledgeItem.groupBy({ by: ['status'], where: { authorId: actor.id }, _count: true });
    }
    return this.db.review.groupBy({ by: ['decision'], where: { reviewerId: actor.id }, _count: true });
  }
}
