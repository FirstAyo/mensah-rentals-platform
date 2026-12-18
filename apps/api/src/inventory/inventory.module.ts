import { Module } from '@nestjs/common';

import { InventoryController } from './inventory.controller';
import { InventoryNoStoreInterceptor } from './inventory-no-store.interceptor';
import { InventoryService } from './inventory.service';
import { InventoryExportController } from './inventory-export.controller';
import { InventoryExportService } from './inventory-export.service';

@Module({
  controllers: [InventoryController, InventoryExportController],
  providers: [
    InventoryNoStoreInterceptor,
    InventoryService,
    InventoryExportService,
  ],
})
export class InventoryModule {}
