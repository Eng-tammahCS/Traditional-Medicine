import { Module } from '@nestjs/common';
import { PublishingModule } from '../publishing/publishing.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { WarningsModule } from '../warnings/warnings.module';
import { ItemsDomainModule } from './items-domain.module';
import { KnowledgeItemsController } from './knowledge-items.controller';

@Module({
  imports: [ItemsDomainModule, PublishingModule, ReviewsModule, WarningsModule],
  controllers: [KnowledgeItemsController],
})
export class KnowledgeItemsModule {}
