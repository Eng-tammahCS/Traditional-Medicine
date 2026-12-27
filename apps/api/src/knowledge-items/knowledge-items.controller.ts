import { Body, Controller, Headers, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ItemDetails, ItemPage, ItemResult, ItemRevisionPage } from './item.responses';
import { RoleCode } from '@traditional-medicine/shared';
import { ApiAuthenticated, CurrentUser, Roles, type Actor } from '../common/access';
import { VersionedWrite } from '../common/concurrency';
import { PageQueryDto } from '../common/pagination';
import { CreateItemDto, ItemQueryDto, UpdateItemDto } from './item.dto';
import { ItemStateMachineService } from './item-state-machine.service';
import { KnowledgeItemsService } from './knowledge-items.service';

@ApiTags('المواد المعرفية')
@ApiAuthenticated()
@Controller('items')
export class KnowledgeItemsController {
  constructor(
    private readonly items: KnowledgeItemsService,
    private readonly workflow: ItemStateMachineService,
  ) {}

  @Post()
  @ApiCreatedResponse({ type: ItemResult, description: 'حُفظت المسودة باسم الموثق الحالي.' })
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'إنشاء مسودة باسم الموثق الحالي' })
  create(@CurrentUser() actor: Actor, @Body() dto: CreateItemDto) {
    return this.items.create(actor, dto);
  }

  @Get()
  @ApiOkResponse({ type: ItemPage, description: 'صفحة من المواد المطابقة ضمن صلاحيات الحساب.' })
  @ApiOperation({ summary: 'بحث داخلي في المواد المتاحة حسب الدور والملكية' })
  list(@CurrentUser() actor: Actor, @Query() query: ItemQueryDto) {
    return this.items.list(actor, query);
  }

  @Get(':id')
  @ApiOkResponse({ type: ItemDetails, description: 'بيانات المادة ومصادرها ومرفقاتها وسجل قرارات المراجعة.' })
  @ApiOperation({ summary: 'تفاصيل المادة الداخلية ومصادرها ومحاذيرها وقراراتها' })
  get(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.items.get(actor, id);
  }

  @Get(':id/revisions')
  @ApiOkResponse({ type: ItemRevisionPage, description: 'تعديلات المادة من الأحدث إلى الأقدم.' })
  @ApiOperation({ summary: 'سجل تعديلات المادة وفاعليها وتغيرات حالتها' })
  revisions(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PageQueryDto,
  ) {
    return this.items.revisions(actor, id, query);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ItemResult, description: 'المادة بعد التعديل وتحديث حالتها.' })
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'تعديل مادة. تعديل المعتمد أو المنشور يعيدها للمراجعة فورًا' })
  @VersionedWrite()
  edit(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateItemDto,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.edit(id, actor, dto, expected);
  }

  @Post(':id/submit')
  @ApiCreatedResponse({ type: ItemResult, description: 'المادة المستوفية للمتطلبات بعد إرسالها للمراجعة.' })
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'إرسال المسودة أو إعادة إرسال المادة بعد التعديل' })
  @VersionedWrite()
  submit(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.change(id, actor, { kind: 'submit' }, expected);
  }
}
