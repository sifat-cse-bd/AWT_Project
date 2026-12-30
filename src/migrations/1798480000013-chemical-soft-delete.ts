import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ChemicalSoftDelete1798480000013 implements MigrationInterface {
  name = 'ChemicalSoftDelete1798480000013';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE chemicals ADD COLUMN deleted_at timestamptz');
  }

  async down(): Promise<void> {
    throw new Error('Cannot remove deleted_at without losing chemical deletion history.');
  }
}
