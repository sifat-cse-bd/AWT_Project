import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity.js';

@Entity('risk_assessments')
export class RiskAssessment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 100 })
  userId: string;

  @Column({ name: 'booking_id', type: 'integer', nullable: true })
  bookingId: number | null;

  @ManyToOne(() => Booking, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'booking_id' })
  booking: Relation<Booking> | null;

  @Column({ type: 'jsonb' })
  input: Record<string, unknown>;

  @Column({ name: 'risk_level', type: 'varchar', length: 12 })
  riskLevel: string;

  @Column({ type: 'jsonb' })
  reasons: string[];

  @Column({ type: 'jsonb' })
  precautions: string[];

  @Column({ name: 'missing_information', type: 'jsonb' })
  missingInformation: string[];

  @Column({ type: 'varchar', length: 40, default: 'Gemini' })
  provider: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
