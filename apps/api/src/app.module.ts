import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import { AttachmentsModule } from './attachments/attachments.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BackupModule } from './backup/backup.module';
import { CategoriesModule } from './categories/categories.module';
import { validateEnvironment, workspaceRoot } from './config/environment';
import { KnowledgeItemsModule } from './knowledge-items/knowledge-items.module';
import { PrismaModule } from './prisma/prisma.module';
import { ReportsModule } from './reports/reports.module';
import { SearchModule } from './search/search.module';
import { SourcesModule } from './sources/sources.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(workspaceRoot, '.env'),
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnvironment,
    }),
    PrismaModule, AuditModule, AuthModule, UsersModule, CategoriesModule, SourcesModule,
    KnowledgeItemsModule, AttachmentsModule, SearchModule, ReportsModule, BackupModule,
  ],
})
export class AppModule {}
