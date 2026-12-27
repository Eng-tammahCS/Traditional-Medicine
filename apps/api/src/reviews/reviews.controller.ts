import { Body, Controller, Headers, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ItemPage, ItemResult } from '../knowledge-items/item.responses';
import { KnowledgeItemStatus, RoleCode } from '@traditional-medicine/shared';
import { ApiAuthenticated, CurrentUser, Roles, type Actor } from '../common/access';
import { VersionedWrite } from '../common/concurrency';
import { ReviewDto } from '../knowledge-items/item.dto';
import { ItemStateMachineService } from '../knowledge-items/item-state-machine.service';
import { KnowledgeItemsService } from '../knowledge-items/knowledge-items.service';
import { ItemFilterDto } from '../search/item-filter';

@ApiTags('المراجعة العلمية')
@ApiAuthenticated()
@Controller()
export class ReviewsController {
  constructor(
    private readonly items: KnowledgeItemsService,
    private readonly workflow: ItemStateMachineService,
  ) {}

  @Get('reviews/queue')
  @ApiOkResponse({ type: ItemPage, description: 'صفحة من المواد قيد المراجعة فقط.' })
  @Roles(RoleCode.SCIENTIFIC_REVIEWER, RoleCode.HEALTH_SPECIALIST, RoleCode.CONTENT_MANAGER, RoleCode.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'المواد المتاحة للمراجعة العلمية' })
  queue(@CurrentUser() actor: Actor, @Query() query: ItemFilterDto) {
    return this.items.list(actor, { ...query, status: KnowledgeItemStatus.IN_REVIEW });
  }

  @Post('items/:id/reviews')
  @ApiCreatedResponse({ type: ItemResult, description: 'حالة المادة بعد حفظ القرار وإشعار الموثق.' })
  @Roles(RoleCode.SCIENTIFIC_REVIEWER)
  @ApiOperation({ summary: 'تسجيل قرار المراجعة وإشعار الموثق' })
  @VersionedWrite()
  review(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDto,
    @Headers('if-match') expected?: string,
  ) {
    return this.workflow.change(id, actor, { kind: 'review', decision: dto.decision, notes: dto.notes }, expected);
  }
}
