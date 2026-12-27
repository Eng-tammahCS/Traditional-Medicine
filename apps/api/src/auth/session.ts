import { JwtModuleOptions } from '@nestjs/jwt';
import type { CookieOptions } from 'express';

export const SESSION_COOKIE = 'tm_session';

export function sessionSeconds(duration = process.env.JWT_EXPIRES_IN ?? '8h'): number {
  const parts = /^([1-9]\d*)(s|m|h|d)?$/.exec(duration);
  const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  const seconds = parts && Number(parts[1]) * units[parts[2] || 's'];
  if (!seconds || !Number.isSafeInteger(seconds) || seconds > 31 * 86400) {
    throw new Error('يجب ضبط JWT_EXPIRES_IN على مدة موجبة لا تتجاوز 31 يومًا.');
  }
  return seconds;
}

export function jwtOptions(): JwtModuleOptions {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret.trim()) < 32 || secret.startsWith('replace-with-')) {
    throw new Error('يتطلب تشغيل المصادقة ضبط JWT_SECRET بقيمة عشوائية قوية.');
  }
  const issuer = 'traditional-medicine';
  const audience = 'traditional-medicine-api';
  return {
    secret,
    signOptions: { algorithm: 'HS256', issuer, audience, expiresIn: sessionSeconds() },
    verifyOptions: { algorithms: ['HS256'], issuer, audience },
  };
}

export function sessionCookieOptions(): CookieOptions {
  return {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  };
}
