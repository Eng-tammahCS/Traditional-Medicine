import { Controller, Get, Query } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, ApiOperation, ApiTags, getSchemaPath } from '@nestjs/swagger';
import { RoleCode as Role } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Roles } from '../common/access';
import { PageQueryDto } from '../common/pagination';
import { ReportsService } from './reports.service';
import { ReviewQueryDto } from './review-query.dto';
import {
  ActivityPage, AuthorCount, CategoryCount, PendingCount, PersonalReviewPage, PublicationCounts, ReviewerCount, TermPage,
} from './report.responses';

@ApiTags('التقارير')
@ApiAuthenticated()
@Roles(Role.SYSTEM_ADMIN, Role.CONTENT_MANAGER)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('categories')
  @ApiOkResponse({ type: [CategoryCount], description: 'جميع التصنيفات وأعداد المواد المرتبطة بها' })
  @ApiOperation({ summary: 'عدد المواد حسب التصنيف الرئيسي والفرعي' })
  categories() { return this.reports.categories(); }

  @Get('in-review')
  @ApiOkResponse({ type: PendingCount, description: 'إجمالي المواد قيد المراجعة' })
  @ApiOperation({ summary: 'عدد المواد التي تنتظر المراجعة' })
  inReview() { return this.reports.pending(); }

  @Get('publication')
  @ApiOkResponse({ type: PublicationCounts, description: 'إحصائية الاعتماد والنشر' })
  @ApiOperation({ summary: 'المواد المعتمدة والمنشورة كلّ على حدة وإجمالًا' })
  publication() { return this.reports.publication(); }

  @Get('top-categories')
  @ApiOkResponse({ type: [CategoryCount], description: 'أكثر التصنيفات استخدامًا، حتى عشرة تصنيفات' })
  @ApiOperation({ summary: 'التصنيفات العشرة الأكثر استخدامًا' })
  topCategories() { return this.reports.topCategories(); }

  @Get('search-terms')
  @ApiOkResponse({ type: TermPage, description: 'تكرار عبارات البحث العام من الأكثر إلى الأقل' })
  @ApiOperation({ summary: 'الكلمات وعبارات البحث الأكثر تكرارًا' })
  searchTerms(@Query() query: PageQueryDto) { return this.reports.terms(query); }

  @Get('activity')
  @ApiOkResponse({ type: ActivityPage, description: 'عدد العمليات والمراجعات والمواد لكل مستخدم' })
  @Roles(Role.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'نشاط المستخدمين والمراجعين حسب سجلات التدقيق' })
  activity(@Query() query: PageQueryDto) { return this.reports.activity(query); }

  @Get('my-reviews')
  @Roles(Role.SCIENTIFIC_REVIEWER)
  @ApiOperation({ summary: 'سجل قرارات المراجع الحالي حسب نوع القرار' })
  @ApiOkResponse({ type: PersonalReviewPage, description: 'عناوين المواد وقرارات المراجع دون ملاحظات داخلية.' })
  myReviews(@CurrentUser() actor: Actor, @Query() query: ReviewQueryDto) {
    return this.reports.myReviews(actor.id, query);
  }

  @Get('mine')
  @ApiExtraModels(AuthorCount, ReviewerCount)
  @ApiOkResponse({
    description: 'أعداد المواد حسب الحالة للباحث، أو أعداد القرارات حسب النوع للمراجع',
    schema: { type: 'array', items: { oneOf: [
      { $ref: getSchemaPath(AuthorCount) }, { $ref: getSchemaPath(ReviewerCount) },
    ] } },
  })
  @Roles(Role.RESEARCHER, Role.SCIENTIFIC_REVIEWER)
  @ApiOperation({ summary: 'ملخص موادي أو قرارات مراجعتي فقط' })
  mine(@CurrentUser() actor: Actor) { return this.reports.mine(actor); }
}
