import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from '../../chemicals/entities/chemical.entity.js';
import { CompatibilitySeverity } from '../enums/compatibility.enum.js';

@Entity('chemical_pair_overrides')
@Unique('uq_chemical_pair_override', ['chemicalAId', 'chemicalBId'])
export class ChemicalPairOverrideEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'chemical_a_id', type: 'varchar', length: 50 })
  chemicalAId: string;

  @Column({ name: 'chemical_b_id', type: 'varchar', length: 50 })
  chemicalBId: string;

  @ManyToOne(() => ChemicalEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_a_id' })
  chemicalA: Relation<ChemicalEntity>;

  @ManyToOne(() => ChemicalEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_b_id' })
  chemicalB: Relation<ChemicalEntity>;

  @Column({ type: 'enum', enum: CompatibilitySeverity })
  severity: CompatibilitySeverity;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'text' })
  recommendation: string;
}
