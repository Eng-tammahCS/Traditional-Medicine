import { Body, Controller, Get, Header, HttpCode, Patch, Post, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Response } from 'express';
import { maxAttachmentBytes } from '../attachments/attachment-file';
import { Actor, ApiAuthenticated, CurrentUser, Public } from '../common/access';
import { UpdateProfileDto } from '../common/account.dto';
import { AccountResponseDto } from '../users/user-response.dto';
import { ChangePasswordDto, LoginDto, LoginResponseDto, SessionAccountDto } from './auth.dto';
import { AuthService } from './auth.service';
import { SESSION_COOKIE, sessionCookieOptions, sessionSeconds } from './session';

@ApiTags('الجلسة والحساب الشخصي')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'بدء الجلسة بحساب مفعّل',
    description: 'تُضبط جلسة HttpOnly افتراضيًا. عند اختيار bearer يُعاد accessToken مع user دون ضبط ملف ارتباط.',
  })
  @ApiOkResponse({
    type: LoginResponseDto,
    description: 'بدأت الجلسة وأُعيدت بيانات الحساب.',
    headers: {
      'Set-Cookie': { description: 'ملف ارتباط الجلسة عند اختيار cookie أو إغفال طريقة التسليم.', schema: { type: 'string' } },
    },
  })
  @ApiUnauthorizedResponse({ description: 'فشل تسجيل الدخول.' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto);
    const user = { ...result.user, maxAttachmentBytes: maxAttachmentBytes() };
    if (dto.delivery === 'bearer') return { user, accessToken: result.accessToken };
    res.cookie(SESSION_COOKIE, result.accessToken, {
      ...sessionCookieOptions(),
      maxAge: sessionSeconds() * 1000,
    });
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  @ApiAuthenticated()
  @ApiOperation({ summary: 'إنهاء جميع جلسات الحساب' })
  @ApiNoContentResponse({ description: 'انتهت جميع الجلسات ومُسح ملف ارتباط الجلسة.' })
  async logout(@CurrentUser() actor: Actor, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(actor.id);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiAuthenticated()
  @ApiOperation({ summary: 'عرض الحساب والدور الحاليين' })
  @ApiOkResponse({ type: SessionAccountDto, description: 'بيانات صاحب الجلسة ودوره الحالي وحدّ رفع المرفقات.' })
  async me(@CurrentUser() actor: Actor) {
    const user = await this.auth.me(actor.id);
    return { ...user, maxAttachmentBytes: maxAttachmentBytes() };
  }

  @Patch('me/profile')
  @ApiAuthenticated()
  @ApiOperation({ summary: 'تعديل الاسم أو البريد الإلكتروني للحساب الحالي' })
  @ApiOkResponse({ type: AccountResponseDto, description: 'بيانات الحساب الشخصي بعد التعديل.' })
  profile(@CurrentUser() actor: Actor, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(actor.id, dto);
  }

  @Patch('me/password')
  @HttpCode(204)
  @ApiAuthenticated()
  @ApiOperation({ summary: 'تغيير كلمة المرور وإنهاء جميع جلسات الحساب' })
  @ApiNoContentResponse({ description: 'تغيّرت كلمة المرور وانتهت الجلسات. يلزم تسجيل الدخول مجددًا.' })
  async password(
    @CurrentUser() actor: Actor,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.changePassword(actor.id, dto);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }
}
