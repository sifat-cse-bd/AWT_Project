import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from '../../chemicals/entities/chemical.entity.js';
import { ShelvesEntity } from '../../storage/entities/shelves.entity.js';
import { StorageEntity } from '../../storage/entities/storage.entity.js';

@Entity('chemical_containers')
export class ChemicalContainer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'chemical_id', type: 'varchar', length: 50 })
  chemicalId: string;

  @ManyToOne(() => ChemicalEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'chemical_id' })
  chemical: Relation<ChemicalEntity>;

  @Column({ type: 'numeric', precision: 14, scale: 3 })
  quantity: string;

  @Column({ type: 'varchar', length: 16 })
  unit: string;

  @Column({ name: 'batch_number', type: 'varchar', length: 120, nullable: true })
  batchNumber: string | null;

  @Column({ name: 'expires_on', type: 'date', nullable: true })
  expiresOn: string | null;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId: string;

  @ManyToOne(() => StorageEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'location_id' })
  location: Relation<StorageEntity>;

  @Column({ name: 'shelf_id', type: 'uuid', nullable: true })
  shelfId: string | null;

  @ManyToOne(() => ShelvesEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'shelf_id' })
  shelf: Relation<ShelvesEntity | null>;

  @Column({ name: 'qr_code', type: 'varchar', length: 64, unique: true })
  qrCode: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
