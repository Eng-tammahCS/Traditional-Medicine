import {
  applyDecorators, createParamDecorator, ExecutionContext, SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { AccountRoleCode, RoleCode } from '@traditional-medicine/shared';
import type { Request } from 'express';

export interface Actor {
  id: string;
  role: RoleCode;
}

export type AuthRequest = Request & { user?: Actor & { role: AccountRoleCode } };
export const PUBLIC_ROUTE = Symbol('public');
export const REQUIRED_ROLES = Symbol('roles');
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);
export const Roles = (...roles: AccountRoleCode[]) => SetMetadata(REQUIRED_ROLES, roles);
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const actor = context.switchToHttp().getRequest<AuthRequest>().user;
  if (!actor) throw new UnauthorizedException('يلزم تسجيل الدخول.');
  return actor;
});

export const ApiAuthenticated = () => applyDecorators(
  ApiBearerAuth('bearer'),
  ApiCookieAuth('cookieAuth'),
  ApiUnauthorizedResponse({ description: 'يلزم تسجيل الدخول بحساب مفعّل.' }),
);
