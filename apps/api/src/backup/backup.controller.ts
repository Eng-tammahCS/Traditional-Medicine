import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Roles } from '../common/access';
import { PageQueryDto } from '../common/pagination';
import { BackupManifestDto, BackupPageDto } from './backup.dto';
import { BackupService } from './backup.service';

@ApiTags('النسخ الاحتياطية')
@ApiAuthenticated()
@Roles(RoleCode.SYSTEM_ADMIN)
@Controller('backups')
export class BackupController {
  constructor(private readonly backups: BackupService) {}

  @Get()
  @ApiOperation({ summary: 'عرض النسخ الاحتياطية المحلية المكتملة' })
  @ApiOkResponse({ type: BackupPageDto, description: 'النسخ المكتملة مرتبة من الأحدث إلى الأقدم.' })
  list(@Query() query: PageQueryDto) {
    return this.backups.list(query);
  }

  @Post()
  @ApiOperation({ summary: 'تصدير قاعدة البيانات والمرفقات إلى مجلد محلي محمي' })
  @ApiCreatedResponse({ type: BackupManifestDto, description: 'بيان النسخة المحفوظة على الخادم.' })
  @ApiResponse({ status: 409, description: 'هناك عملية تصدير جارية.' })
  @ApiResponse({ status: 503, description: 'لم يكتمل تصدير النسخة.' })
  create(@CurrentUser() actor: Actor) {
    return this.backups.create(actor.id);
  }
}
