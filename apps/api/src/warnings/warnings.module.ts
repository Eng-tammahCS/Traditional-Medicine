import { Module } from '@nestjs/common';
import { ItemsDomainModule } from '../knowledge-items/items-domain.module';
import { WarningsController } from './warnings.controller';
import { WarningsService } from './warnings.service';

@Module({
  imports: [ItemsDomainModule],
  controllers: [WarningsController],
  providers: [WarningsService],
})
export class WarningsModule {}
