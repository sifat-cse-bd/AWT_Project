import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { ChemicalContainer } from './container.entity.js';
import { StockTransactionType } from '../enums/stock-transaction-type.enum.js';

@Entity('stock_transactions')
export class StockTransaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'container_id', type: 'uuid' })
  containerId: string;

  @ManyToOne(() => ChemicalContainer, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'container_id' })
  container: Relation<ChemicalContainer>;

  @Column({ type: 'enum', enum: StockTransactionType, enumName: 'stock_transactions_type_enum' })
  type: StockTransactionType;

  @Column({ type: 'numeric', precision: 14, scale: 3 })
  quantity: string;

  @Column({ name: 'quantity_before', type: 'numeric', precision: 14, scale: 3 })
  quantityBefore: string;

  @Column({ name: 'quantity_after', type: 'numeric', precision: 14, scale: 3 })
  quantityAfter: string;

  @Column({ name: 'from_location_id', type: 'uuid', nullable: true })
  fromLocationId: string | null;

  @Column({ name: 'to_location_id', type: 'uuid', nullable: true })
  toLocationId: string | null;

  @Column({ name: 'performed_by', type: 'varchar', length: 100 })
  performedBy: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
