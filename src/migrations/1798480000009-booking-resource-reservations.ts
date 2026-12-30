import { MigrationInterface, QueryRunner } from 'typeorm';

export class BookingResourceReservations1798480000009 implements MigrationInterface {
  name = 'BookingResourceReservations1798480000009';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN chemical_requests jsonb NOT NULL DEFAULT '[]'::jsonb`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN equipment_requests jsonb NOT NULL DEFAULT '[]'::jsonb`);
    await queryRunner.query(`CREATE TABLE booking_reservations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id integer NOT NULL REFERENCES bookings("bookingId") ON DELETE RESTRICT,
      container_id uuid REFERENCES chemical_containers(id) ON DELETE RESTRICT,
      equipment_id integer REFERENCES equipments("equipId") ON DELETE RESTRICT,
      quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
      unit varchar(16) NOT NULL,
      status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','RELEASED','CONSUMED')),
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT ck_booking_reservation_one_resource CHECK ((container_id IS NOT NULL)::integer + (equipment_id IS NOT NULL)::integer = 1)
    )`);
    await queryRunner.query(`CREATE INDEX ix_booking_reservation_container_active ON booking_reservations(container_id) WHERE status = 'ACTIVE'`);
    await queryRunner.query(`CREATE INDEX ix_booking_reservation_equipment_active ON booking_reservations(equipment_id) WHERE status = 'ACTIVE'`);
    await queryRunner.query(`CREATE INDEX ix_booking_reservation_booking_status ON booking_reservations(booking_id, status)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve reservation history.');
  }
}
