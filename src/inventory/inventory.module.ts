import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module.js';
import { CompatibilityModule } from '../safety/compatibility.module.js';
import { ChemicalContainer } from './entities/container.entity.js';
import { StockTransaction } from './entities/stock-transaction.entity.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ChemicalContainer, StockTransaction]), CompatibilityModule, AuditModule],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
