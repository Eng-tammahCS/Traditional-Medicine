import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/access';
import { PublicSearchDto, PublicSourcesDto } from './item-filter';
import { SearchService } from './search.service';
import { PublicCategory, PublicItemDetail, PublicSearchPage, PublicSourcePage } from './public.responses';

@ApiTags('الأرشيف العام')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly search: SearchService) {}

  @Get('categories')
  @ApiOkResponse({ type: [PublicCategory], description: 'التصنيفات المتاحة في الأرشيف' })
  @ApiOperation({ summary: 'التصنيفات النشطة والفروع المتاحة' })
  categories() {
    return this.search.categories();
  }

  @Get('sources')
  @ApiOkResponse({ type: PublicSourcePage, description: 'مصادر المواد المنشورة فقط لاختيار مرشّح البحث' })
  @ApiOperation({ summary: 'تصفّح عناوين المصادر المرتبطة بمواد منشورة' })
  sources(@Query() query: PublicSourcesDto) {
    return this.search.sources(query);
  }

  @Get('items')
  @ApiOkResponse({ type: PublicSearchPage, description: 'صفحة نتائج للمواد المنشورة' })
  @ApiOperation({ summary: 'البحث في الأرشيف المنشور فقط' })
  items(@Query() query: PublicSearchDto) {
    return this.search.find(query);
  }

  @Get('items/:idOrSlug')
  @ApiOkResponse({ type: PublicItemDetail, description: 'بيانات المادة المتاحة للزائر' })
  @ApiOperation({ summary: 'التفاصيل التوثيقية والمصادر والمحاذير والمرفقات المنشورة' })
  @ApiNotFoundResponse({ description: 'لا توجد مادة منشورة بهذا المعرّف.' })
  item(@Param('idOrSlug') id: string) {
    return this.search.detail(id);
  }
}
