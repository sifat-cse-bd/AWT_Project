import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalEntity } from '../../chemicals/entities/chemical.entity.js';
import { StorageEntity } from '../../storages/entities/storage.entity.js';
import { ShelvesEntity } from '../../storages/entities/shelves.entity.js';

@Entity('storage_items')
export class StorageItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'chemical_id', type: 'varchar', length: 50 })
  chemicalId: string;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId: string;

  @Column({ name: 'shelf_id', type: 'uuid', nullable: true })
  shelfId: string | null;

  @ManyToOne(() => ChemicalEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chemical_id' })
  chemical: Relation<ChemicalEntity>;

  @ManyToOne(() => StorageEntity, (storage) => storage.storageItems, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'location_id' })
  storage: Relation<StorageEntity>;

  @ManyToOne(() => ShelvesEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'shelf_id' })
  shelf: Relation<ShelvesEntity | null>;

  @Column({ type: 'numeric', precision: 12, scale: 3, nullable: true })
  quantity: number | null;

  @Column({
    name: 'quantity_unit',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  quantityUnit: string | null;
}
