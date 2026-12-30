import { Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';
import { StorageController } from './storage.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageEntity } from './entities/storage.entity.js';
import { ShelvesEntity } from './entities/shelves.entity.js';
import { AuditModule } from '../audit/audit.module.js';


@Module({
  imports: [TypeOrmModule.forFeature([StorageEntity, ShelvesEntity]), AuditModule],
  controllers: [StorageController],
  providers: [StorageService],
})
export class StorageModule {}
