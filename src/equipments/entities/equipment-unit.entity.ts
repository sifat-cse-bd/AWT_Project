import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { StorageEntity } from '../../storage/entities/storage.entity.js';
import { Equipment } from './equipment.entity.js';
import { EquipmentStatus } from './equipment-status.enum.js';

@Entity('equipment_units')
export class EquipmentUnit {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'equipment_id', type: 'integer' }) equipmentId: number;
  @ManyToOne(() => Equipment, (equipment) => equipment.units, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipment_id' }) equipment: Relation<Equipment>;
  @Column({ name: 'serial_number', type: 'varchar', length: 120, unique: true }) serialNumber: string;
  @Column({ name: 'qr_code', type: 'varchar', length: 64, unique: true }) qrCode: string;
  @Column({ type: 'enum', enum: EquipmentStatus, enumName: 'equipment_units_status_enum', default: EquipmentStatus.AVAILABLE }) status: EquipmentStatus;
  @Column({ type: 'text', nullable: true }) condition: string | null;
  @Column({ name: 'storage_id', type: 'uuid', nullable: true }) storageId: string | null;
  @ManyToOne(() => StorageEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'storage_id' }) storage: Relation<StorageEntity> | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}
