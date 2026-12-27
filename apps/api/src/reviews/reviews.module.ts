import { Module } from '@nestjs/common';
import { ItemsDomainModule } from '../knowledge-items/items-domain.module';
import { ReviewsController } from './reviews.controller';

@Module({ imports: [ItemsDomainModule], controllers: [ReviewsController] })
export class ReviewsModule {}
