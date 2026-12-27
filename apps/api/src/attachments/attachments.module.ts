import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { maxAttachmentBytes } from './attachment-file';
import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';

@Module({
  imports: [
    MulterModule.registerAsync({
      useFactory: () => ({
        defParamCharset: 'utf8',
        // The multipart parser signals the limit on reaching it. Validate exact size again in the service.
        limits: { fileSize: maxAttachmentBytes() + 1, files: 1, fields: 3, fieldSize: 128, parts: 5 },
      }),
    }),
  ],
  controllers: [AttachmentsController],
  providers: [AttachmentsService],
})
export class AttachmentsModule {}
