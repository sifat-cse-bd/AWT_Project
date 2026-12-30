import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { ChemicalHazardTagEntity } from '../chemicals/entities/chemical-hazard-tag.entity.js';
import { ShelvesEntity } from '../storage/entities/shelves.entity.js';
import { StorageEntity } from '../storage/entities/storage.entity.js';
import { ChemicalPairOverrideEntity } from './entities/chemical-pair-override.entity.js';
import { HazardTagEntity } from './entities/hazard-tag.entity.js';
import { IncompatibilityRuleEntity } from './entities/incompatibility-rule.entity.js';
import { SafetyOverrideLogEntity } from './entities/safety-override-log.entity.js';
import { StorageItemEntity } from './entities/storage-item.entity.js';
import { CompatibilityEngineService } from './compatibility-engine.service.js';
import { InventoryService } from './inventory.service.js';
import { SafetyAssistantService } from './safety-assistant.service.js';
import { SafetyAdminService } from './safety-admin.service.js';
import { AuditModule } from '../audit/audit.module.js';
import { SafetyController } from './safety.controller.js';
import { StorageItemsController } from './storage-items.controller.js';

@Module({
  imports: [
    AuditModule,
    TypeOrmModule.forFeature([
      ChemicalEntity,
      ChemicalHazardTagEntity,
      ShelvesEntity,
      StorageEntity,
      HazardTagEntity,
      IncompatibilityRuleEntity,
      ChemicalPairOverrideEntity,
      SafetyOverrideLogEntity,
      StorageItemEntity,
    ]),
  ],
  controllers: [SafetyController, StorageItemsController],
  providers: [
    CompatibilityEngineService,
    InventoryService,
    SafetyAssistantService,
    SafetyAdminService,
  ],
  exports: [CompatibilityEngineService, SafetyAssistantService],
})
export class CompatibilityModule {}
