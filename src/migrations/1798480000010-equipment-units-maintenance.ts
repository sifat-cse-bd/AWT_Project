import { MigrationInterface, QueryRunner } from 'typeorm';

export class EquipmentUnitsMaintenance1798480000010 implements MigrationInterface {
  name = 'EquipmentUnitsMaintenance1798480000010';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE equipments ADD COLUMN tracking_mode varchar(12) NOT NULL DEFAULT 'QUANTITY'`);
    await queryRunner.query(`CREATE TYPE public.equipment_units_status_enum AS ENUM ('AVAILABLE','IN_USE','MAINTENANCE','DAMAGED','RETIRED')`);
    await queryRunner.query(`CREATE TABLE equipment_units (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      equipment_id integer NOT NULL REFERENCES equipments("equipId") ON DELETE CASCADE,
      serial_number varchar(120) NOT NULL UNIQUE,
      qr_code varchar(64) NOT NULL UNIQUE,
      status public.equipment_units_status_enum NOT NULL DEFAULT 'AVAILABLE',
      condition text,
      storage_id uuid REFERENCES storages(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE TABLE equipment_maintenance_records (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      equipment_unit_id uuid NOT NULL REFERENCES equipment_units(id) ON DELETE RESTRICT,
      maintenance_date date NOT NULL,
      cost numeric(12,2) NOT NULL CHECK (cost >= 0),
      description text NOT NULL,
      completed_at timestamptz,
      performed_by varchar(100) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE INDEX ix_equipment_units_equipment_status ON equipment_units(equipment_id, status)');
    await queryRunner.query('CREATE INDEX ix_equipment_maintenance_unit_date ON equipment_maintenance_records(equipment_unit_id, maintenance_date DESC)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to retain equipment and maintenance history.');
  }
}
