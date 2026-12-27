import { ApiProperty } from '@nestjs/swagger';
import { ACCOUNT_ROLE_CODES, AccountRoleCode } from '@traditional-medicine/shared';
import { ProfileDto } from '../common/account.dto';
import { PageResult } from '../common/pagination';

export class AccountResponseDto extends ProfileDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: [...ACCOUNT_ROLE_CODES] })
  role: AccountRoleCode;

  @ApiProperty({ description: 'حالة تفعيل الحساب' })
  isActive: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class UsersPageDto extends PageResult {
  @ApiProperty({ type: [AccountResponseDto] })
  items: AccountResponseDto[];
}

export class AccountRoleDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: [...ACCOUNT_ROLE_CODES] })
  code: AccountRoleCode;

  @ApiProperty({ description: 'اسم الدور بالعربية' })
  nameAr: string;
}
