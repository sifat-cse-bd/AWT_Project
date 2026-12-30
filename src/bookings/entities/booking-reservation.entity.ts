import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Booking } from './booking.entity.js';
import { ChemicalContainer } from '../../inventory/entities/container.entity.js';
import { Equipment } from '../../equipments/entities/equipment.entity.js';

export enum ReservationStatus { ACTIVE = 'ACTIVE', RELEASED = 'RELEASED', CONSUMED = 'CONSUMED' }

@Entity('booking_reservations')
export class BookingReservation {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ name: 'booking_id', type: 'integer' }) bookingId: number;
  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'booking_id' }) booking: Relation<Booking>;

  @Column({ name: 'container_id', type: 'uuid', nullable: true }) containerId: string | null;
  @ManyToOne(() => ChemicalContainer, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'container_id' }) container: Relation<ChemicalContainer> | null;

  @Column({ name: 'equipment_id', type: 'integer', nullable: true }) equipmentId: number | null;
  @ManyToOne(() => Equipment, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'equipment_id' }) equipment: Relation<Equipment> | null;

  @Column({ type: 'numeric', precision: 14, scale: 3 }) quantity: string;
  @Column({ type: 'varchar', length: 16 }) unit: string;
  @Column({ type: 'varchar', length: 12, default: ReservationStatus.ACTIVE }) status: ReservationStatus;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
