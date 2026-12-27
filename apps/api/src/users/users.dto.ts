import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { ACCOUNT_ROLE_CODES, AccountRoleCode } from '@traditional-medicine/shared';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, Length, ValidateIf } from 'class-validator';
import { ProfileDto } from '../common/account.dto';
import { PageQueryDto } from '../common/pagination';
import { PasswordField } from '../common/password';

export class CreateUserDto extends ProfileDto {
  @PasswordField()
  password: string;

  @ApiProperty({ enum: [...ACCOUNT_ROLE_CODES] })
  @IsIn(ACCOUNT_ROLE_CODES)
  role: AccountRoleCode;
}

export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const), {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional()
  @ValidateIf((_obj, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class UsersQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'بحث بالاسم أو البريد الإلكتروني' })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  q?: string;

  @ApiPropertyOptional({ enum: [...ACCOUNT_ROLE_CODES] })
  @IsOptional()
  @IsIn(ACCOUNT_ROLE_CODES)
  role?: AccountRoleCode;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  isActive?: boolean;
}
