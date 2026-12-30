import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { Equipment } from '../equipments/entities/equipment.entity.js';
import { FileStorageModule } from '../file-storage/file-storage.module.js';
import { CatalogMediaController } from './catalog-media.controller.js';
import { CatalogMediaService } from './catalog-media.service.js';
import { ItemImage } from './entities/item-image.entity.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([ItemImage, ChemicalEntity, Equipment]), FileStorageModule, AuditModule],
  controllers: [CatalogMediaController],
  providers: [CatalogMediaService],
})
export class CatalogMediaModule {}
