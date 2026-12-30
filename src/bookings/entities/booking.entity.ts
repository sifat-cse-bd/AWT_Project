import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    OneToOne,
    PrimaryGeneratedColumn,
    RelationId,
    UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Group } from '../../groups/entities/group.entity.js';
import { Slot } from '../../slots/entities/slot.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { BookingStatus } from './booking-status.enum.js';

@Entity('bookings')
export class Booking {
    @PrimaryGeneratedColumn()
    bookingId: number;

    @Column({ type: 'varchar', length: 500 })
    title: string;

    @Column({ type: 'enum', enum: BookingStatus, enumName: 'bookings_status_enum', default: BookingStatus.SUBMITTED })
    status: BookingStatus;

    @Column({ type: 'text', default: '' })
    purpose: string;

    @Column({ type: 'text', default: '' })
    procedure: string;

    @Column({ name: 'temperature_c', type: 'numeric', precision: 8, scale: 2, nullable: true })
    temperatureC: string | null;

    @Column({ name: 'pressure_kpa', type: 'numeric', precision: 10, scale: 2, nullable: true })
    pressureKpa: string | null;

    @Column({ name: 'emergency_contact', type: 'varchar', length: 40, default: '' })
    emergencyContact: string;

    @Column({ name: 'team_member_ids', type: 'jsonb', default: () => "'[]'::jsonb" })
    teamMemberIds: string[];

    @Column({ name: 'chemical_requests', type: 'jsonb', default: () => "'[]'::jsonb" })
    chemicalRequests: Array<{ chemicalId: string; quantity: number; unit: string }>;

    @Column({ name: 'equipment_requests', type: 'jsonb', default: () => "'[]'::jsonb" })
    equipmentRequests: Array<{ equipmentId: number; quantity: number }>;

    @Column({ name: 'requested_slot_id', type: 'integer', nullable: true })
    requestedSlotId: number | null;

    @ManyToOne(() => Slot, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'requested_slot_id' })
    requestedSlot?: Relation<Slot> | null;

    @Column({ name: 'agreement_version', type: 'varchar', length: 80, default: 'PLACEHOLDER-LEGAL-REVIEW' })
    agreementVersion: string;

    @Column({ name: 'agreement_accepted_at', type: 'timestamptz', nullable: true })
    agreementAcceptedAt: Date | null;

    @Column({ name: 'rejection_reason', type: 'text', nullable: true })
    rejectionReason: string | null;

    @Column({ name: 'checked_in_at', type: 'timestamptz', nullable: true })
    checkedInAt: Date | null;

    @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
    completedAt: Date | null;

    @OneToOne(() => Group, (group) => group.booking, {
        nullable: false,
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
    })
    @JoinColumn({ name: 'groupName', referencedColumnName: 'name' })
    group: Relation<Group>;

    @RelationId((booking: Booking) => booking.group)
    groupName: string;

    @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'userId', referencedColumnName: 'userId' })
    manager?: Relation<User> | null;

    @RelationId((booking: Booking) => booking.manager)
    userId?: string | null;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;

    @Column({ type: 'timestamptz', nullable: true })
    cancelAt?: Date | null;

    @OneToMany(() => Slot, (slot) => slot.booking)
    slots?: Relation<Slot[]>;

}
