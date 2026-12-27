import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { ApiAuthenticated, Roles } from '../common/access';
import { AuditQueryDto } from './audit-query.dto';
import { AuditPageDto } from './audit-response.dto';
import { AuditService } from './audit.service';

@ApiTags('سجل التدقيق')
@ApiAuthenticated()
@Roles(RoleCode.SYSTEM_ADMIN)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'استعراض سجل العمليات الحساسة حسب الفاعل والعملية والكيان' })
  @ApiOkResponse({ type: AuditPageDto, description: 'صفحة من عمليات التدقيق المطابقة، مرتبة من الأحدث إلى الأقدم.' })
  list(@Query() query: AuditQueryDto) {
    return this.audit.list(query);
  }
}
