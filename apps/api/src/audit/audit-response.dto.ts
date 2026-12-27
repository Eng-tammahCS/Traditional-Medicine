import { ApiProperty } from '@nestjs/swagger';
import { AuditAction } from '@traditional-medicine/shared';
import { PageResult } from '../common/pagination';

class AuditActorDto {
  @ApiProperty({ description: 'الاسم الحالي لمن نفّذ العملية' })
  fullName: string;
}

export class AuditEntryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  actorId: string;

  @ApiProperty({ type: AuditActorDto })
  actor: AuditActorDto;

  @ApiProperty({ enum: AuditAction })
  action: AuditAction;

  @ApiProperty({ description: 'نوع الكيان الذي أُجريت عليه العملية' })
  entityType: string;

  @ApiProperty({ description: 'معرّف الكيان' })
  entityId: string;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true, description: 'تفاصيل تختلف حسب العملية' })
  details: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;
}

export class AuditPageDto extends PageResult {
  @ApiProperty({ type: [AuditEntryDto] })
  items: AuditEntryDto[];
}
