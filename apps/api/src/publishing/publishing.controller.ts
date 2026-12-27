import { Body, Controller, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ItemResult } from '../knowledge-items/item.responses';
import { RoleCode } from '@traditional-medicine/shared';
import { ApiAuthenticated, CurrentUser, Roles, type Actor } from '../common/access';
import { VersionedWrite } from '../common/concurrency';
import { ReasonDto } from '../knowledge-items/item.dto';
import { ItemStateMachineService } from '../knowledge-items/item-state-machine.service';

@ApiTags('النشر والأرشفة')
@ApiAuthenticated()
@Controller('items/:id')
export class PublishingController {
  constructor(private readonly workflow: ItemStateMachineService) {}

  @Post('publish')
  @ApiCreatedResponse({ type: ItemResult, description: 'المادة المنشورة وتاريخ نشرها.' })
  @Roles(RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'نشر مادة معتمدة للعامة' })
  @VersionedWrite()
  publish(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.change(id, actor, { kind: 'publish' }, expected);
  }

  @Post('return-to-review')
  @ApiCreatedResponse({ type: ItemResult, description: 'المادة قيد المراجعة بعد حجبها عن الزوار.' })
  @Roles(RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'سحب المادة المعتمدة أو المنشورة وإعادتها للمراجعة' })
  @VersionedWrite()
  returnToReview(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.change(id, actor, { kind: 'return', reason: dto.reason }, expected);
  }

  @Post('archive')
  @ApiCreatedResponse({ type: ItemResult, description: 'المادة المؤرشفة مع السبب وتاريخ الأرشفة.' })
  @Roles(RoleCode.CONTENT_MANAGER, RoleCode.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'أرشفة المادة أو سحبها العاجل مع توثيق السبب' })
  @VersionedWrite()
  archive(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.change(id, actor, { kind: 'archive', reason: dto.reason }, expected);
  }
}
