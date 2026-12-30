import { Column, DeleteDateColumn, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import {
  MeasuringUnit,
  PhysicalState,
  StockStatus,
  StorageCategory,
} from '../enums/chemical.enum.js';
import { ChemicalHazardTagEntity } from './chemical-hazard-tag.entity.js';

@Entity('chemicals')
export class ChemicalEntity {
  @PrimaryColumn({ type: 'varchar', length: 50, unique: true })
  id: string; // exp: CH-1001

  @Column({ type: 'varchar', length: 255, nullable: false })
  name: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  synonyms: string[];

  @Column({
    name: 'cas_number',
    type: 'varchar',
    length: 100,
    unique: true,
    nullable: true,
  })
  casNumber?: string;

  @Column({
    name: 'chemical_formula',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  chemicalFormula?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  concentration?: string | null;

  @Column({ name: 'sds_summary', type: 'text', nullable: true })
  sdsSummary?: string | null;

  @Column({ name: 'hazard_data_verified', type: 'boolean', default: false })
  hazardDataVerified: boolean;

  @Column({
    name: 'physical_state',
    type: 'enum',
    enum: PhysicalState,
    nullable: false,
  })
  physicalState: PhysicalState;

  @Column({
    name: 'storage_category',
    type: 'enum',
    enum: StorageCategory,
    nullable: false,
  })
  storageCategory: StorageCategory;

  @Column({
    name: 'light_sensitive',
    type: 'boolean',
    default: false,
    nullable: false,
  })
  lightSensitive: boolean;

  @Column({
    name: 'min_temp_req',
    type: 'decimal',
    precision: 6,
    scale: 2,
    nullable: true,
  })
  minTempReq?: number | null;

  @Column({
    name: 'max_temp_req',
    type: 'decimal',
    precision: 6,
    scale: 2,
    nullable: true,
  })
  maxTempReq?: number | null;

  @Column({ type: 'enum', enum: MeasuringUnit, nullable: false })
  unit: MeasuringUnit; // exp: ml, g, L

  @Column({
    name: 'min_threshold',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: false,
  })
  minThreshold: number;

  @Column({
    name: 'total_stock_volume',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: false,
  })
  totalStockVolume: number;

  @Column({
    name: 'stock_status',
    type: 'enum',
    enum: StockStatus,
    nullable: false,
  })
  stockStatus: StockStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description?: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @OneToMany(
    () => ChemicalHazardTagEntity,
    (chemicalHazardTag) => chemicalHazardTag.chemical,
  )
  hazardTags: Relation<ChemicalHazardTagEntity[]>;
}
