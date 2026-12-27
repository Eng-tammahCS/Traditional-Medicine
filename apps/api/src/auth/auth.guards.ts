import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { AccountRoleCode } from '@traditional-medicine/shared';
import { isUUID } from 'class-validator';
import { AuthRequest, PUBLIC_ROUTE, REQUIRED_ROLES } from '../common/access';
import { accountRole } from '../common/account';
import { PrismaService } from '../prisma/prisma.service';
import { SESSION_COOKIE } from './session';

interface SessionPayload {
  sub: string;
  ver: number;
  exp: number;
}

function checkRequestOrigin(req: AuthRequest) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;

  // Browsers send Origin or fetch metadata for unsafe cookie requests.
  // A non-browser client may send neither. Login needs the same protection.
  const origin = req.get('Origin');
  const trusted = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  const sameOrigin = req.protocol + '://' + req.get('Host');
  if (origin ? origin !== trusted && origin !== sameOrigin : req.get('Sec-Fetch-Site') === 'cross-site') {
    throw new ForbiddenException('مصدر الطلب غير مسموح به.');
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
      context.getHandler(), context.getClass(),
    ]);
    const auth = req.get('Authorization');
    if (isPublic || !auth) checkRequestOrigin(req);
    if (isPublic) return true;

    const token: unknown = auth
      ? /^Bearer ([^\s]+)$/i.exec(auth)?.[1]
      : req.cookies?.[SESSION_COOKIE];
    if (!token || typeof token !== 'string') throw new UnauthorizedException('يلزم تسجيل الدخول.');

    let payload: SessionPayload;
    try {
      payload = await this.jwt.verifyAsync<SessionPayload>(token);
    } catch {
      throw new UnauthorizedException('الجلسة غير صالحة أو منتهية.');
    }
    if (!isUUID(payload?.sub) || !Number.isSafeInteger(payload.ver) || !Number.isSafeInteger(payload.exp)) {
      throw new UnauthorizedException('الجلسة غير صالحة.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: { select: { code: true } }, isActive: true, tokenVersion: true },
    });
    if (!user?.isActive || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException('لم تعد الجلسة صالحة.');
    }
    req.user = { id: user.id, role: accountRole(user.role.code) };
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<AccountRoleCode[]>(REQUIRED_ROLES, [
      context.getHandler(), context.getClass(),
    ]);
    const actor = context.switchToHttp().getRequest<AuthRequest>().user;
    if (roles && (!actor || !roles.includes(actor.role))) {
      throw new ForbiddenException('ليست لديك صلاحية لتنفيذ هذه العملية.');
    }
    return true;
  }
}
