import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  CompatibilitySeverity,
  HazardCategory,
} from '../enums/compatibility.enum.js';

@Entity('safety_override_logs')
export class SafetyOverrideLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'chemical_a_id',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  chemicalAId: string | null;

  @Column({
    name: 'chemical_b_id',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  chemicalBId: string | null;

  @Column({ name: 'location_id', type: 'uuid', nullable: true })
  locationId: string | null;

  @Column({ name: 'user_id', type: 'varchar', length: 100, nullable: true })
  userId: string | null;

  @Column({
    name: 'event_type',
    type: 'varchar',
    length: 16,
    default: 'WARNING',
  })
  eventType: 'WARNING' | 'OVERRIDE';

  @Column({ type: 'enum', enum: CompatibilitySeverity })
  severity: CompatibilitySeverity;

  @Column({ name: 'hazard_category', type: 'enum', enum: HazardCategory })
  hazardCategory: HazardCategory;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'text', nullable: true })
  recommendation: string | null;

  @Column({ type: 'text', nullable: true })
  overrideReason: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
