import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from '../entities/chemical.entity.js';


@Entity('chemical_hazards')
export class ChemicalHazard {
  @PrimaryColumn({ type: 'varchar', length: 50, unique: true })
  id: string; // exp: HAZ-00001

  @Column({ name: 'chemical_id', type: 'varchar', length: 50, nullable: false })
  chemicalId: string;

  @ManyToOne(() => ChemicalEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_id' })
  chemical: Relation<ChemicalEntity>;

  @Column({
    name: 'hazard_class',
    type: 'varchar',
    length: 64,
    nullable: false,
  })
  hazardClass: string;

  @Column({ name: 'hazard_description', type: 'text', nullable: true })
  hazardDescription?: string;
}
