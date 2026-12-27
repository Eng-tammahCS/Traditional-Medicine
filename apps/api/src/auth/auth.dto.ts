import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, ValidateIf } from 'class-validator';
import { EmailDto } from '../common/account.dto';
import { PasswordField } from '../common/password';
import { AccountResponseDto } from '../users/user-response.dto';

export class LoginDto extends EmailDto {
  @PasswordField(1)
  password: string;

  @ApiPropertyOptional({ enum: ['cookie', 'bearer'], default: 'cookie' })
  @ValidateIf((_obj, value) => value !== undefined)
  @IsIn(['cookie', 'bearer'])
  delivery?: 'cookie' | 'bearer';
}

export class SessionAccountDto extends AccountResponseDto {
  @ApiProperty({
    type: 'integer', minimum: 1, example: 15728640,
    description: 'الحد الأقصى لحجم المرفق الواحد بالبايت وفق إعدادات الخادم.',
  })
  maxAttachmentBytes: number;
}

export class LoginResponseDto {
  @ApiProperty({ type: SessionAccountDto })
  user: SessionAccountDto;

  @ApiPropertyOptional({ format: 'jwt', description: 'رمز الجلسة عند اختيار bearer فقط.' })
  accessToken?: string;
}

export class ChangePasswordDto {
  @PasswordField(1)
  currentPassword: string;

  @PasswordField()
  newPassword: string;
}
