import { MigrationInterface, QueryRunner } from 'typeorm';

export class StorageHierarchyAndSlotRoom1798480000008 implements MigrationInterface {
  name = 'StorageHierarchyAndSlotRoom1798480000008';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE storages ADD COLUMN building_name varchar(120) NOT NULL DEFAULT 'MAIN'`);
    await queryRunner.query(`ALTER TABLE storages ADD COLUMN room_name varchar(120) NOT NULL DEFAULT 'LAB'`);
    await queryRunner.query(`ALTER TABLE storages ADD COLUMN qr_code varchar(64) NOT NULL DEFAULT gen_random_uuid()::text`);
    await queryRunner.query(`ALTER TABLE storages ADD COLUMN parent_id uuid REFERENCES storages(id) ON DELETE SET NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX uq_storages_qr_code ON storages(qr_code)`);
    await queryRunner.query(`ALTER TABLE slots ADD COLUMN room varchar(120) NOT NULL DEFAULT 'MAIN'`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to retain location QR identities.');
  }
}
