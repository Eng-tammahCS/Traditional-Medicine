import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsByteLength, IsString, Matches, MinLength } from 'class-validator';
import { hash } from 'bcryptjs';

// bcrypt ignores input past 72 UTF-8 bytes, including for non-Latin passwords.
export const PasswordField = (minLength = 8) => applyDecorators(
  ApiProperty({ format: 'password', writeOnly: true, minLength, description: 'الحد الأعلى 72 بايت بترميز UTF-8.' }),
  IsString(),
  MinLength(minLength),
  IsByteLength(1, 72),
  Matches(/\S/),
);

export function hashPassword(value: string) {
  return hash(value, 12);
}
