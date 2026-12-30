import { MigrationInterface, QueryRunner } from 'typeorm';

export class BookingWorkflow1798480000005 implements MigrationInterface {
  name = 'BookingWorkflow1798480000005';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE public.bookings_status_enum AS ENUM ('DRAFT','SUBMITTED','APPROVED','CONFIRMED','CHECKED_IN','COMPLETED','REJECTED','CANCELLED','NO_SHOW','EXPIRED')`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN status public.bookings_status_enum NOT NULL DEFAULT 'SUBMITTED'`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN purpose text NOT NULL DEFAULT ''`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN procedure text NOT NULL DEFAULT ''`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN temperature_c numeric(8,2)`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN pressure_kpa numeric(10,2)`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN emergency_contact varchar(40) NOT NULL DEFAULT ''`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN team_member_ids jsonb NOT NULL DEFAULT '[]'::jsonb`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN requested_slot_id integer REFERENCES slots(id) ON DELETE SET NULL`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN agreement_version varchar(80) NOT NULL DEFAULT 'PLACEHOLDER-LEGAL-REVIEW'`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN agreement_accepted_at timestamptz`);
    await queryRunner.query(`ALTER TABLE bookings ADD COLUMN rejection_reason text`);
    await queryRunner.query(`UPDATE bookings SET status = CASE WHEN "cancelAt" IS NOT NULL THEN 'CANCELLED'::public.bookings_status_enum WHEN "userId" IS NOT NULL THEN 'APPROVED'::public.bookings_status_enum ELSE 'SUBMITTED'::public.bookings_status_enum END`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to retain booking and audit history.');
  }
}
