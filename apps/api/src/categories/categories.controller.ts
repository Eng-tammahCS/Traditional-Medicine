import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Roles } from '../common/access';
import { CategoriesService } from './categories.service';
import { CategoryPageDto, CategoryQueryDto, CategoryResponseDto, CreateCategoryDto, UpdateCategoryDto } from './category.dto';

@ApiTags('التصنيفات')
@ApiAuthenticated()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'عرض التصنيفات الداخلية وتصفية الفروع حسب التصنيف الأب' })
  @ApiOkResponse({ type: CategoryPageDto, description: 'صفحة من التصنيفات المطابقة للمرشحات.' })
  list(@Query() query: CategoryQueryDto) {
    return this.categories.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'عرض تصنيف بالمعرّف' })
  @ApiOkResponse({ type: CategoryResponseDto, description: 'بيانات التصنيف وحالة تفعيله.' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.get(id);
  }

  @Post()
  @Roles(RoleCode.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'إضافة تصنيف رئيسي أو فرعي' })
  @ApiCreatedResponse({ type: CategoryResponseDto, description: 'التصنيف الجديد.' })
  create(@CurrentUser() actor: Actor, @Body() dto: CreateCategoryDto) {
    return this.categories.create(actor.id, dto);
  }

  @Patch(':id')
  @Roles(RoleCode.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'تعديل التصنيف أو تفعيله أو تعطيله' })
  @ApiOkResponse({ type: CategoryResponseDto, description: 'بيانات التصنيف بعد التعديل.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: Actor,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categories.update(id, actor.id, dto);
  }
}
