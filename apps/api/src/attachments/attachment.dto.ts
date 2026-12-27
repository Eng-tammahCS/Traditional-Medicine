import { ApiProperty } from '@nestjs/swagger';
import { AttachmentTargetType } from '@traditional-medicine/shared';
import { Equals, IsEnum, IsUUID } from 'class-validator';

export class AttachmentUploadDto {
  @ApiProperty({ enum: AttachmentTargetType })
  @IsEnum(AttachmentTargetType)
  targetType: AttachmentTargetType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  targetId: string;

  @ApiProperty({ enum: ['true'], description: 'أقرّ بأن لدي حق رفع الملف وإتاحته عند النشر.' })
  @Equals('true', { message: 'يجب الإقرار بحقوق رفع المرفق وإتاحته.' })
  rightsConfirmed: 'true';
}

// Multipart fields are validated separately from the file handled by Multer.
export class AttachmentUploadForm extends AttachmentUploadDto {
  @ApiProperty({ type: 'string', format: 'binary', description: 'PDF، JPEG أو PNG' })
  file: string;
}

export class AttachmentMetadataDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'نسخة المخطوط.pdf' }) originalName: string;
  @ApiProperty({ enum: ['application/pdf', 'image/jpeg', 'image/png'] }) mimeType: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) sizeBytes: number;
}

export class UploadedAttachmentDto extends AttachmentMetadataDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) itemId: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) sourceId: string | null;
  @ApiProperty({ example: true }) rightsConfirmed: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}
