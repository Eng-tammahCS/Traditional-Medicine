import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACCOUNT_ROLE_CODES, AuditAction, isAccountRoleCode, RoleCode } from '@traditional-medicine/shared';
import { AuditService } from '../audit/audit.service';
import { accountSelect, accountView } from '../common/account';
import { pagination } from '../common/pagination';
import { hashPassword } from '../common/password';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto, UsersQueryDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  roles() {
    return this.prisma.role.findMany({
      where: { code: { in: [...ACCOUNT_ROLE_CODES] } },
      select: { id: true, code: true, nameAr: true },
      orderBy: { code: 'asc' },
    });
  }

  async list(query: UsersQueryDto) {
    const { q, role, isActive, page, pageSize } = query;
    const where: Prisma.UserWhereInput = {
      isActive,
      role: role ? { code: role } : undefined,
      OR: q ? [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ] : undefined,
    };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where, select: accountSelect, ...pagination(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: users.map(accountView), total, page, pageSize };
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: accountSelect });
    if (!user) throw new NotFoundException('الحساب غير موجود.');
    return accountView(user);
  }

  async create(actorId: string, dto: CreateUserDto) {
    if (!isAccountRoleCode(dto.role)) throw new BadRequestException('لا يمكن إسناد هذا الدور إلى حساب.');
    const passwordHash = await hashPassword(dto.password);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: dto.fullName, email: dto.email, passwordHash,
          role: { connect: { code: dto.role } },
        },
        select: accountSelect,
      });
      await this.audit.record(tx, actorId, AuditAction.USER_CREATED, 'User', user.id, { role: dto.role });
      return accountView(user);
    });
  }

  async update(actorId: string, id: string, dto: UpdateUserDto) {
    const { role, isActive, fullName, email } = dto;
    if (role !== undefined && !isAccountRoleCode(role)) {
      throw new BadRequestException('لا يمكن إسناد هذا الدور إلى حساب.');
    }
    if ([role, isActive, fullName, email].every((value) => value === undefined)) {
      throw new BadRequestException('اختر حقلًا واحدًا للتعديل على الأقل.');
    }

    // Serialize the active-admin count with the update to prevent concurrent lockout.
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id }, select: accountSelect });
      if (!before) throw new NotFoundException('الحساب غير موجود.');
      const roleChanged = role !== undefined && role !== before.role.code;
      const statusChanged = isActive !== undefined && before.isActive !== isActive;
      if (before.isActive && before.role.code === RoleCode.SYSTEM_ADMIN && (roleChanged || statusChanged)) {
        const activeAdmins = await tx.user.count({
          where: { isActive: true, role: { code: RoleCode.SYSTEM_ADMIN } },
        });
        if (activeAdmins < 2) throw new ConflictException('يلزم بقاء مدير نظام مفعّل واحد على الأقل.');
      }
      const user = await tx.user.update({
        where: { id },
        data: {
          email, fullName, isActive,
          role: role ? { connect: { code: role } } : undefined,
          tokenVersion: roleChanged || statusChanged ? { increment: 1 } : undefined,
        },
        select: accountSelect,
      });
      if (statusChanged) {
        await this.audit.record(tx, actorId, AuditAction.USER_STATUS_CHANGED, 'User', id, {
          isActive: user.isActive,
        });
      }
      if (roleChanged || email !== undefined || fullName !== undefined || !statusChanged) {
        await this.audit.record(tx, actorId, AuditAction.USER_UPDATED, 'User', id, {
          previousRole: before.role.code, role: user.role.code,
          emailChanged: before.email !== user.email,
          fullNameChanged: before.fullName !== user.fullName,
        });
      }
      return accountView(user);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
