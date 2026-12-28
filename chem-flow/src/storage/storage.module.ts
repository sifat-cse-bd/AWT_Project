import { Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';
import { StorageController } from './storage.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageEntity } from './entities/storage.entity.js';
import { ShelvesEntity } from './entities/shelves.entity.js';


@Module({
  imports: [TypeOrmModule.forFeature([StorageEntity, ShelvesEntity])],
  controllers: [StorageController],
  providers: [StorageService],
})
export class StorageModule {}
