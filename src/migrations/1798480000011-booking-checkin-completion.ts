import { MigrationInterface, QueryRunner } from 'typeorm';

export class BookingCheckInCompletion1798480000011 implements MigrationInterface {
  name = 'BookingCheckInCompletion1798480000011';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE bookings ADD COLUMN checked_in_at timestamptz');
    await queryRunner.query('ALTER TABLE bookings ADD COLUMN completed_at timestamptz');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve booking completion history.');
  }
}
