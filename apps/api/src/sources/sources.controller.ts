import { Body, Controller, Headers, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Roles } from '../common/access';
import { VersionedWrite } from '../common/concurrency';
import {
  CreateSourceDto, SourceDetailsDto, SourcePageDto, SourceQueryDto, SourceResponseDto, UpdateSourceDto,
} from './source.dto';
import { SourcesService } from './sources.service';

@ApiTags('المصادر')
@ApiAuthenticated()
@Controller('sources')
export class SourcesController {
  constructor(private readonly sources: SourcesService) {}

  @Get()
  @ApiOperation({ summary: 'عرض مكتبة المصادر المسموح بها والبحث في عناوينها' })
  @ApiOkResponse({ type: SourcePageDto, description: 'صفحة من المصادر المتاحة للمستخدم.' })
  list(@CurrentUser() actor: Actor, @Query() query: SourceQueryDto) {
    return this.sources.list(actor, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'عرض المصدر وبيانات مرفقاته' })
  @ApiOkResponse({ type: SourceDetailsDto, description: 'تفاصيل المصدر وقائمة مرفقاته.' })
  get(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.sources.get(actor, id);
  }

  @Post()
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'توثيق مصدر جديد' })
  @ApiCreatedResponse({ type: SourceResponseDto, description: 'المصدر الموثّق حديثًا.' })
  create(@CurrentUser() actor: Actor, @Body() dto: CreateSourceDto) {
    return this.sources.create(actor, dto);
  }

  @Patch(':id')
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'تعديل مصدر غير مرتبط بمادة مقفلة' })
  @ApiOkResponse({ type: SourceResponseDto, description: 'بيانات المصدر بعد التعديل.' })
  @VersionedWrite()
  update(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSourceDto,
    @Headers('if-match') expected?: string,
  ) {
    return this.sources.update(actor, id, dto, expected);
  }
}
