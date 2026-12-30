import { Module } from '@nestjs/common';
import { ChemicalsService } from './chemicals.service.js';
import { ChemicalsController } from './chemicals.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChemicalEntity } from './entities/chemical.entity.js';
import { ChemicalHazardTagEntity } from './entities/chemical-hazard-tag.entity.js';
import { HazardTagEntity } from '../safety/entities/hazard-tag.entity.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChemicalEntity,
      ChemicalHazardTagEntity,
      HazardTagEntity,
    ]),
    AuditModule,
  ],
  controllers: [ChemicalsController],
  providers: [ChemicalsService],
})
export class ChemicalsModule {}
