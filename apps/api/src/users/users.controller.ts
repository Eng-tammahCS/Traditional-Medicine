import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Roles } from '../common/access';
import { AccountResponseDto, AccountRoleDto, UsersPageDto } from './user-response.dto';
import { CreateUserDto, UpdateUserDto, UsersQueryDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('إدارة الحسابات')
@ApiAuthenticated()
@Roles(RoleCode.SYSTEM_ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'قائمة المستخدمين حسب الاسم أو الدور أو حالة التفعيل' })
  @ApiOkResponse({ type: UsersPageDto, description: 'صفحة من الحسابات المطابقة وإجمالي عددها.' })
  list(@Query() query: UsersQueryDto) {
    return this.users.list(query);
  }

  @Get('roles')
  @ApiOperation({ summary: 'الأدوار التي يمكن إسنادها إلى حساب' })
  @ApiOkResponse({ type: [AccountRoleDto], description: 'أدوار الحسابات الخمسة وأسماؤها العربية.' })
  roles() {
    return this.users.roles();
  }

  @Get(':id')
  @ApiOperation({ summary: 'عرض حساب مستخدم' })
  @ApiOkResponse({ type: AccountResponseDto, description: 'بيانات الحساب ودوره وحالة تفعيله.' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  @Post()
  @ApiOperation({ summary: 'إنشاء حساب مفعّل بدور واحد' })
  @ApiCreatedResponse({ type: AccountResponseDto, description: 'أُنشئ الحساب وأُسند إليه الدور المحدد.' })
  create(@CurrentUser() actor: Actor, @Body() dto: CreateUserDto) {
    return this.users.create(actor.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'تعديل بيانات الحساب أو دوره أو حالة تفعيله' })
  @ApiOkResponse({ type: AccountResponseDto, description: 'بيانات الحساب بعد التعديل.' })
  update(
    @CurrentUser() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(actor.id, id, dto);
  }
}
