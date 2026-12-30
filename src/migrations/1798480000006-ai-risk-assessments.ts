import { MigrationInterface, QueryRunner } from 'typeorm';

export class AiRiskAssessments1798480000006 implements MigrationInterface {
  name = 'AiRiskAssessments1798480000006';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE risk_assessments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id varchar(100) NOT NULL,
      booking_id integer REFERENCES bookings("bookingId") ON DELETE SET NULL,
      input jsonb NOT NULL,
      risk_level varchar(12) NOT NULL CHECK (risk_level IN ('LOW','MEDIUM','HIGH','UNKNOWN')),
      reasons jsonb NOT NULL,
      precautions jsonb NOT NULL,
      missing_information jsonb NOT NULL,
      provider varchar(40) NOT NULL DEFAULT 'Gemini',
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE INDEX ix_risk_assessments_booking_created ON risk_assessments(booking_id, created_at DESC)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve AI assessment records.');
  }
}
