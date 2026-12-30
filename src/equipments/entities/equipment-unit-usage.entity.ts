import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity.js';
import { EquipmentUnit } from './equipment-unit.entity.js';

@Entity('equipment_unit_usages')
export class EquipmentUnitUsage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'booking_id', type: 'integer' }) bookingId: number;
  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'booking_id' }) booking: Relation<Booking>;
  @Column({ name: 'equipment_unit_id', type: 'uuid' }) equipmentUnitId: string;
  @ManyToOne(() => EquipmentUnit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'equipment_unit_id' }) equipmentUnit: Relation<EquipmentUnit>;
  @Column({ name: 'checkout_condition', type: 'text' }) checkoutCondition: string;
  @Column({ name: 'return_condition', type: 'text', nullable: true }) returnCondition: string | null;
  @Column({ default: false }) damaged: boolean;
  @Column({ name: 'checked_out_by', type: 'varchar', length: 100 }) checkedOutBy: string;
  @Column({ name: 'returned_by', type: 'varchar', length: 100, nullable: true }) returnedBy: string | null;
  @CreateDateColumn({ name: 'checked_out_at', type: 'timestamptz' }) checkedOutAt: Date;
  @Column({ name: 'returned_at', type: 'timestamptz', nullable: true }) returnedAt: Date | null;
}
