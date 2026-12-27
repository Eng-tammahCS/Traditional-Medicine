import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import { pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  async list(query: CategoryQueryDto) {
    const where = { parentId: query.parentId };
    const [items, total] = await this.db.$transaction([
      this.db.category.findMany({
        where, ...pagination(query), orderBy: [{ nameAr: 'asc' }, { id: 'asc' }],
      }),
      this.db.category.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string) {
    const category = await this.db.category.findUnique({ where: { id } });
    if (!category) throw new NotFoundException('التصنيف غير موجود.');
    return category;
  }

  private async checkParent(tx: Prisma.TransactionClient, parentId?: string | null) {
    if (!parentId) return;
    const parent = await tx.category.findUnique({ where: { id: parentId } });
    if (!parent || parent.parentId !== null || !parent.isActive) {
      throw new BadRequestException('اختر تصنيفًا رئيسيًا مفعّلًا للتصنيف الفرعي.');
    }
  }

  create(actorId: string, dto: CreateCategoryDto) {
    return this.db.$transaction(async tx => {
      await this.checkParent(tx, dto.parentId);
      const category = await tx.category.create({ data: dto });
      await this.audit.record(tx, actorId, AuditAction.CATEGORY_CREATED, 'Category', category.id);
      return category;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  update(id: string, actorId: string, dto: UpdateCategoryDto) {
    if (!Object.values(dto).some(value => value !== undefined)) {
      throw new BadRequestException('أدخل بيانات التصنيف المطلوب تعديلها.');
    }
    return this.db.$transaction(async tx => {
      const current = await tx.category.findUnique({
        where: { id },
        include: { _count: { select: { children: true, primaryItems: true, subcategoryItems: true } } },
      });
      if (!current) throw new NotFoundException('التصنيف غير موجود.');
      if (dto.parentId !== undefined && (dto.parentId?.toLowerCase() ?? null) !== current.parentId) {
        if (dto.parentId?.toLowerCase() === current.id) throw new BadRequestException('لا يمكن جعل التصنيف أبًا لنفسه.');
        const { children, primaryItems, subcategoryItems } = current._count;
        if (children || primaryItems || subcategoryItems) {
          throw new ConflictException('لا يمكن نقل تصنيف مرتبط بمواد أو بتصنيفات فرعية.');
        }
        await this.checkParent(tx, dto.parentId);
      }
      const updated = await tx.category.update({ where: { id }, data: dto });
      await this.audit.record(tx, actorId, AuditAction.CATEGORY_UPDATED, 'Category', id, {
        fields: Object.keys(dto).filter(key => dto[key as keyof UpdateCategoryDto] !== undefined),
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
