import { ApiProperty } from '@nestjs/swagger';
import { PageResult } from '../common/pagination';
import type { BackupService } from './backup.service';

export class BackupManifestDto implements Awaited<ReturnType<BackupService['create']>> {
  @ApiProperty({ description: 'معرّف مجلد النسخة الاحتياطية داخل مخزن النسخ.' }) id: string;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ example: 'public', description: 'مخطط قاعدة البيانات المصدّر.' }) schema: string;
  @ApiProperty({ type: 'integer', minimum: 0 }) attachmentCount: number;
  @ApiProperty({ type: 'integer', minimum: 0, description: 'مجموع أحجام المرفقات بالبايت.' })
  attachmentBytes: number;
  @ApiProperty({ type: 'integer', minimum: 1, description: 'حجم ملف قاعدة البيانات بالبايت.' })
  databaseBytes: number;
}

export class BackupPageDto extends PageResult {
  @ApiProperty({ type: [BackupManifestDto] }) items: BackupManifestDto[];
}
