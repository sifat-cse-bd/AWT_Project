import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { ShelvesEntity } from './shelves.entity.js';
import { StorageType, LightCondition } from '../enum/storage.enum.js';
import { CabinetType } from '../../safety/enums/compatibility.enum.js';
import { StorageItemEntity } from '../../safety/entities/storage-item.entity.js';

@Entity('storages')
export class StorageEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string;

  @Column({ name: 'building_name', type: 'varchar', length: 120, default: 'MAIN' })
  buildingName: string;

  @Column({ name: 'room_name', type: 'varchar', length: 120, default: 'LAB' })
  roomName: string;

  @Column({ name: 'qr_code', type: 'varchar', length: 64, unique: true })
  qrCode: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @ManyToOne(() => StorageEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parent_id' })
  parent: Relation<StorageEntity> | null;

  @Column()
  name: string;

  @Column()
  shelfNumber: number;

  @Column({ type: 'enum', enum: StorageType })
  type: StorageType;

  @Column({ name: 'cabinet_type', type: 'varchar', length: 32, nullable: true })
  cabinetType: CabinetType | null;

  @Column({ type: 'enum', enum: LightCondition })
  lightCondition: LightCondition;

  @Column({ type: 'float', nullable: true })
  minTemp: number | null;

  @Column({ type: 'float', nullable: true })
  maxTemp: number | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(() => ShelvesEntity, (shelf) => shelf.storage, {
    cascade: ['insert', 'update'],
  })
  shelves: Relation<ShelvesEntity[]>;

  @OneToMany(() => StorageItemEntity, (item) => item.storage)
  storageItems: Relation<StorageItemEntity[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date | null;
}

// @PrimaryGeneratedColumn({ name: 'compartment_id' })
// compartmentId: number;

// @Column({
//     name: 'compartment_code',
//     type: 'varchar',
//     length: 50,
//     unique: true,
// })
// compartmentCode: string;

// @Column({ name: 'parent_code', type: 'varchar', length: 50 })
// parentCode: string;

// @Column({ name: 'type', type: 'varchar', length: 50 })
// type: string;

// @Column({ name: 'allowed_category', type: 'varchar', length: 100 })
// allowedCategory: string;

// @Column({ name: 'door_type', type: 'varchar', length: 20, nullable: true })
// doorType: string;

// @Column({
//     name: 'min_temp',
//     type: 'decimal',
//     precision: 5,
//     scale: 2,
//     nullable: true,
// })
// minTemp: number;

// @Column({
//     name: 'max_temp',
//     type: 'decimal',
//     precision: 5,
//     scale: 2,
//     nullable: true,
// })
// maxTemp: number;

// @OneToMany(() => Shelf, (shelf) => shelf.compartment)
// shelves: Shelf[];

// @Column({ name: 'description', type: 'text', nullable: true })
// description: string;

// @CreateDateColumn({ name: 'created_at' })
// createdAt: Date;

// @UpdateDateColumn({ name: 'updated_at' })
// updatedAt: Date;

// @DeleteDateColumn({ name: 'deleted_at' })
// deletedAt: Date;
