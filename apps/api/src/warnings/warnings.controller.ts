import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ItemResult, ItemWarning, WarningResult } from '../knowledge-items/item.responses';
import { RoleCode } from '@traditional-medicine/shared';
import { ApiAuthenticated, CurrentUser, Roles, type Actor } from '../common/access';
import { CompletenessDto, WarningDto } from '../knowledge-items/item.dto';
import { KnowledgeItemsService } from '../knowledge-items/knowledge-items.service';
import { WarningsService } from './warnings.service';

@ApiTags('المحاذير والسلامة')
@ApiAuthenticated()
@Controller('items/:id')
export class WarningsController {
  constructor(private readonly warnings: WarningsService, private readonly items: KnowledgeItemsService) {}

  @Get('warnings')
  @ApiOkResponse({ type: [ItemWarning], description: 'محاذير المادة مع أسماء من أضافوها، بدءًا بالأحدث.' })
  @ApiOperation({ summary: 'محاذير المادة ودرجة أهميتها وهوية من أضافها' })
  list(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.items.warnings(actor, id);
  }

  @Post('warnings')
  @ApiCreatedResponse({ type: WarningResult, description: 'المحذور المضاف مع درجة أهميته ومعرّف صاحبه.' })
  @Roles(RoleCode.RESEARCHER, RoleCode.SCIENTIFIC_REVIEWER, RoleCode.HEALTH_SPECIALIST, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'إضافة محذور أثناء إعداد المادة أو مراجعتها' })
  add(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: WarningDto) {
    return this.warnings.add(id, actor, dto);
  }

  @Patch('incomplete')
  @ApiOkResponse({ type: ItemResult, description: 'المادة بعد حفظ علامة عدم اكتمال المعلومات.' })
  @Roles(RoleCode.SCIENTIFIC_REVIEWER, RoleCode.HEALTH_SPECIALIST, RoleCode.CONTENT_MANAGER)
  @ApiOperation({ summary: 'تعيين علامة عدم اكتمال المعلومات أثناء المراجعة' })
  mark(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CompletenessDto) {
    return this.warnings.setIncomplete(id, actor, dto);
  }
}
