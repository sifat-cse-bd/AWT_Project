import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from './chemical.entity.js';
import { HazardTagEntity } from '../../safety/entities/hazard-tag.entity.js';

@Entity('chemical_hazard_tags')
export class ChemicalHazardTagEntity {
  @PrimaryColumn({ name: 'chemical_id', type: 'varchar', length: 50 })
  chemicalId: string;

  @PrimaryColumn({ name: 'hazard_tag_id', type: 'uuid' })
  hazardTagId: string;

  @ManyToOne(() => ChemicalEntity, (chemical) => chemical.hazardTags, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_id' })
  chemical: Relation<ChemicalEntity>;

  @ManyToOne(() => HazardTagEntity, (hazardTag) => hazardTag.chemicals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'hazard_tag_id' })
  hazardTag: Relation<HazardTagEntity>;
}
