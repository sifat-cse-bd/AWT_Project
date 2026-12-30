import { Module } from '@nestjs/common';
import { EquipmentsService } from './equipments.service.js';
import { EquipmentsController } from './equipments.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipment } from './entities/equipment.entity.js'; 
import {UsersModule} from '../users/users.module.js';
import { User } from '../users/entities/user.entity.js';
import { AuditModule } from '../audit/audit.module.js';
import { EquipmentUnit } from './entities/equipment-unit.entity.js';
import { EquipmentMaintenanceRecord } from './entities/maintenance-record.entity.js';
import { StorageEntity } from '../storage/entities/storage.entity.js';
import { EquipmentUnitUsage } from './entities/equipment-unit-usage.entity.js';
@Module({
  imports: [TypeOrmModule.forFeature([Equipment, User, EquipmentUnit, EquipmentMaintenanceRecord, EquipmentUnitUsage, StorageEntity]), UsersModule, AuditModule],
  controllers: [EquipmentsController],
  providers: [EquipmentsService],
})
export class EquipmentsModule {}
