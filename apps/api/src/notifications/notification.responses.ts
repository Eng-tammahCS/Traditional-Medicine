import { ApiProperty } from '@nestjs/swagger';
import { PageResult } from '../common/pagination';

export class NotificationResult {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) userId: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) itemId: string | null;
  @ApiProperty() message: string;
  @ApiProperty({ type: Date, nullable: true, description: 'وقت القراءة، يظل فارغًا قبل القراءة الأولى' })
  readAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class NotificationPage extends PageResult {
  @ApiProperty({ type: [NotificationResult] }) items: NotificationResult[];
  @ApiProperty({ type: 'integer', minimum: 0, description: 'إجمالي الإشعارات غير المقروءة للحساب' })
  unread: number;
}
