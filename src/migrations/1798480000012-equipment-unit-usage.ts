import { MigrationInterface, QueryRunner } from 'typeorm';

export class EquipmentUnitUsage1798480000012 implements MigrationInterface {
  name = 'EquipmentUnitUsage1798480000012';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE equipment_unit_usages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id integer NOT NULL REFERENCES bookings("bookingId") ON DELETE RESTRICT,
      equipment_unit_id uuid NOT NULL REFERENCES equipment_units(id) ON DELETE RESTRICT,
      checkout_condition text NOT NULL,
      return_condition text,
      damaged boolean NOT NULL DEFAULT false,
      checked_out_by varchar(100) NOT NULL,
      returned_by varchar(100),
      checked_out_at timestamptz NOT NULL DEFAULT now(),
      returned_at timestamptz
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX uq_equipment_unit_active_usage ON equipment_unit_usages(equipment_unit_id) WHERE returned_at IS NULL`);
    await queryRunner.query(`CREATE INDEX ix_equipment_unit_usage_booking ON equipment_unit_usages(booking_id, equipment_unit_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve equipment condition history.');
  }
}
