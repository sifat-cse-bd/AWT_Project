import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { EquipmentUnit } from './equipment-unit.entity.js';
import { EquipmentStatus } from './equipment-status.enum.js';

export { EquipmentStatus } from './equipment-status.enum.js';

export enum EquipmentTrackingMode { QUANTITY = 'QUANTITY', SERIALIZED = 'SERIALIZED' }

@Entity('equipments')
export class Equipment {
  @PrimaryGeneratedColumn()
  equipId: number;

  @Column()
  name: string;

  @Column()
  description: string;

  @Column({ type: 'int' })
  totalQty: number;

  @Column({ type: 'int' })
  availability: number;

  @Column({ type: 'enum', enum: EquipmentStatus, enumName: 'equipments_status_enum', default: EquipmentStatus.AVAILABLE })
  status: EquipmentStatus;

  @Column({ name: 'tracking_mode', type: 'varchar', length: 12, default: EquipmentTrackingMode.QUANTITY })
  trackingMode: EquipmentTrackingMode;

  @Column({ name: 'lab_assistant_id', type: 'varchar', length: 100, nullable: true })
  labAssistantId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lab_assistant_id', referencedColumnName: 'userId' })
  labAssistant: Relation<User> | null;

  @OneToMany(() => EquipmentUnit, (unit) => unit.equipment)
  units: Relation<EquipmentUnit[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date | null;
}
