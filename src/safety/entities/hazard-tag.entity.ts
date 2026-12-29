import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalHazardTagEntity } from '../../chemicals/entities/chemical-hazard-tag.entity.js';

@Entity('hazard_tags')
export class HazardTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 64 })
  code: string;

  @Column({ length: 128 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(
    () => ChemicalHazardTagEntity,
    (chemicalHazardTag) => chemicalHazardTag.hazardTag,
  )
  chemicals: Relation<ChemicalHazardTagEntity[]>;
}
