import { Module } from '@nestjs/common';
import { PublicController } from './public.controller';
import { SearchService } from './search.service';

@Module({ controllers: [PublicController], providers: [SearchService] })
export class SearchModule {}
