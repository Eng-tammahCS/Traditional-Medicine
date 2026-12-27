import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AccountRoleCode, isAccountRoleCode } from '@traditional-medicine/shared';

export const accountSelect = {
  id: true,
  fullName: true,
  email: true,
  role: { select: { code: true } },
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

export function accountRole(code: string): AccountRoleCode {
  if (!isAccountRoleCode(code)) throw new UnauthorizedException('لا يمكن استخدام هذا الدور لتسجيل الدخول.');
  return code;
}

export function accountView(user: Account) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: accountRole(user.role.code),
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
