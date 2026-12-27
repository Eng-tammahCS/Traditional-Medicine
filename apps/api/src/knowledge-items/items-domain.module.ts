import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ItemStateMachineService } from './item-state-machine.service';
import { KnowledgeItemsService } from './knowledge-items.service';

@Module({
  imports: [NotificationsModule],
  providers: [KnowledgeItemsService, ItemStateMachineService],
  exports: [KnowledgeItemsService, ItemStateMachineService],
})
export class ItemsDomainModule {}
