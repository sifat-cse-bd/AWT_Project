import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { EquipmentUnit } from './equipment-unit.entity.js';

@Entity('equipment_maintenance_records')
export class EquipmentMaintenanceRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'equipment_unit_id', type: 'uuid' }) equipmentUnitId: string;
  @ManyToOne(() => EquipmentUnit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'equipment_unit_id' }) equipmentUnit: Relation<EquipmentUnit>;
  @Column({ name: 'maintenance_date', type: 'date' }) maintenanceDate: string;
  @Column({ type: 'numeric', precision: 12, scale: 2 }) cost: string;
  @Column({ type: 'text' }) description: string;
  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true }) completedAt: Date | null;
  @Column({ name: 'performed_by', type: 'varchar', length: 100 }) performedBy: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
