import {
  applyDecorators, Body, Controller, Headers, Get, Header, Param, ParseUUIDPipe, Post, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody, ApiConsumes, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation,
  ApiProduces, ApiResponse, ApiTags,
} from '@nestjs/swagger';
import { RoleCode } from '@traditional-medicine/shared';
import { Actor, ApiAuthenticated, CurrentUser, Public, Roles } from '../common/access';
import { VersionedWrite } from '../common/concurrency';
import { AttachmentUploadDto, AttachmentUploadForm, UploadedAttachmentDto } from './attachment.dto';
import { AttachmentsService } from './attachments.service';

const FileDownload = () => applyDecorators(
  Header('Cache-Control', 'private, no-store'),
  Header('X-Content-Type-Options', 'nosniff'),
  ApiProduces('application/pdf', 'image/jpeg', 'image/png'),
  ApiOkResponse({
    description: 'محتوى المرفق للتنزيل بصيغته الأصلية.',
    schema: { type: 'string', format: 'binary' },
  }),
  ApiNotFoundResponse({ description: 'المرفق غير موجود أو غير متاح.' }),
);

@ApiTags('المرفقات')
@Controller()
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Post('attachments/upload')
  @ApiAuthenticated()
  @Roles(RoleCode.RESEARCHER, RoleCode.CONTENT_MANAGER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'رفع مرفق لمادة أو مصدر مع إقرار الحقوق' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: AttachmentUploadForm })
  @ApiCreatedResponse({ type: UploadedAttachmentDto, description: 'حُفظ المرفق ورُبط بمادة أو مصدر واحد.' })
  @ApiResponse({ status: 413, description: 'تجاوز حجم الملف الحد المسموح.' })
  @ApiResponse({ status: 415, description: 'نوع الملف أو محتواه غير مسموح.' })
  @VersionedWrite()
  upload(
    @CurrentUser() actor: Actor,
    @Body() dto: AttachmentUploadDto,
    @UploadedFile() file: Express.Multer.File,
    @Headers('if-match') expected?: string,
  ) {
    return this.attachments.upload(actor, dto, file, expected);
  }

  @Get('attachments/:id')
  @ApiAuthenticated()
  @FileDownload()
  @ApiOperation({ summary: 'تنزيل مرفق وفق صلاحيات الاطلاع الداخلية' })
  download(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.attachments.download(actor, id);
  }

  @Get('public/attachments/:id')
  @Public()
  @FileDownload()
  @ApiOperation({ summary: 'تنزيل مرفق مرتبط بمادة منشورة' })
  publicDownload(@Param('id', ParseUUIDPipe) id: string) {
    return this.attachments.publicDownload(id);
  }
}
