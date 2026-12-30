import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from '../../chemicals/entities/chemical.entity.js';
import { Equipment } from '../../equipments/entities/equipment.entity.js';

@Entity('item_images')
export class ItemImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'chemical_id', type: 'varchar', length: 50, nullable: true })
  chemicalId: string | null;

  @ManyToOne(() => ChemicalEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_id' })
  chemical: Relation<ChemicalEntity> | null;

  @Column({ name: 'equipment_id', type: 'integer', nullable: true })
  equipmentId: number | null;

  @ManyToOne(() => Equipment, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipment_id' })
  equipment: Relation<Equipment> | null;

  @Column({ name: 'storage_key', type: 'varchar', length: 500, unique: true })
  storageKey: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 80 })
  mimeType: string;

  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName: string;

  @Column({ name: 'is_cover', type: 'boolean', default: false })
  isCover: boolean;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
