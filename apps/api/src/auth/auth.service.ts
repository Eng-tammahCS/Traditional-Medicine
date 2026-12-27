import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuditAction } from '@traditional-medicine/shared';
import { compare } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { accountSelect, accountView } from '../common/account';
import { UpdateProfileDto } from '../common/account.dto';
import { hashPassword } from '../common/password';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  // Always do a password comparison, including for an unknown email address.
  private readonly dummyHash = hashPassword(randomBytes(32).toString('hex'));

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async login({ email, password }: LoginDto) {
    const credentials = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, tokenVersion: true },
    });
    const valid = await compare(password, credentials?.passwordHash ?? await this.dummyHash);
    if (!valid || !credentials) throw new UnauthorizedException('بيانات تسجيل الدخول غير صحيحة.');

    const { id, tokenVersion } = credentials;
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.user.findUnique({
        where: { id, isActive: true, tokenVersion, email },
        select: accountSelect,
      });
      if (!profile) throw new UnauthorizedException('بيانات تسجيل الدخول غير صحيحة.');
      const user = accountView(profile);
      const accessToken = await this.jwt.signAsync({ sub: id, ver: tokenVersion });
      await this.audit.record(tx, id, AuditAction.AUTH_LOGIN, 'User', id);
      return { user, accessToken };
    });
  }

  async logout(id: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { tokenVersion: { increment: 1 } },
        select: { id: true },
      });
      await this.audit.record(tx, id, AuditAction.AUTH_LOGOUT, 'User', id);
    });
  }

  async me(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id, isActive: true },
      select: accountSelect,
    });
    if (!user) throw new UnauthorizedException('الحساب غير متاح.');
    return accountView(user);
  }

  async updateProfile(id: string, { fullName, email }: UpdateProfileDto) {
    if (fullName === undefined && email === undefined) {
      throw new BadRequestException('اختر حقلًا واحدًا للتعديل على الأقل.');
    }
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id, isActive: true },
        data: { fullName, email },
        select: accountSelect,
      });
      await this.audit.record(tx, id, AuditAction.USER_UPDATED, 'User', id, {
        changedFields: Object.keys({ ...(fullName && { fullName }), ...(email && { email }) }),
      });
      return accountView(user);
    });
  }

  async changePassword(id: string, { currentPassword, newPassword }: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id, isActive: true },
      select: { passwordHash: true, tokenVersion: true },
    });
    if (!user || !await compare(currentPassword, user.passwordHash)) {
      throw new BadRequestException('كلمة المرور الحالية غير صحيحة.');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException('اختر كلمة مرور مختلفة عن كلمة المرور الحالية.');
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id, isActive: true, tokenVersion: user.tokenVersion, passwordHash: user.passwordHash },
        data: { passwordHash, tokenVersion: { increment: 1 } },
      });
      if (!result.count) throw new UnauthorizedException('تغيرت بيانات الحساب. سجّل الدخول مجددًا.');
      await this.audit.record(tx, id, AuditAction.USER_PASSWORD_CHANGED, 'User', id);
    });
  }
}
