import { Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NotificationPage, NotificationResult } from './notification.responses';
import { ApiAuthenticated, CurrentUser, type Actor } from '../common/access';
import { PageQueryDto } from '../common/pagination';
import { NotificationsService } from './notifications.service';

@ApiTags('الإشعارات')
@ApiAuthenticated()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOkResponse({ type: NotificationPage, description: 'صفحة من إشعارات الحساب وإجمالي غير المقروء.' })
  @ApiOperation({ summary: 'إشعارات الحساب الحالي وعدد غير المقروء' })
  list(@CurrentUser() actor: Actor, @Query() query: PageQueryDto) {
    return this.notifications.list(actor.id, query);
  }

  @Patch(':id/read')
  @ApiOkResponse({ type: NotificationResult, description: 'الإشعار مع وقت قراءته الأولى.' })
  @ApiOperation({ summary: 'تحديد إشعار من حسابك كمقروء' })
  markRead(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.markRead(actor.id, id);
  }
}
