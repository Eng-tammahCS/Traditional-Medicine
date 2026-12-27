import { Module } from '@nestjs/common';
import { ItemsDomainModule } from '../knowledge-items/items-domain.module';
import { PublishingController } from './publishing.controller';

@Module({ imports: [ItemsDomainModule], controllers: [PublishingController] })
export class PublishingModule {}
