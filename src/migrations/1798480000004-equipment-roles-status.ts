import { MigrationInterface, QueryRunner } from 'typeorm';

export class EquipmentRolesStatus1798480000004 implements MigrationInterface {
  name = 'EquipmentRolesStatus1798480000004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE public.equipments_status_enum AS ENUM ('AVAILABLE','IN_USE','MAINTENANCE','DAMAGED','RETIRED')`);
    await queryRunner.query(`ALTER TABLE equipments ADD COLUMN status public.equipments_status_enum NOT NULL DEFAULT 'AVAILABLE'`);
    await queryRunner.query(`ALTER TABLE equipments ADD COLUMN lab_assistant_id varchar(100)`);
    await queryRunner.query(`ALTER TABLE equipments ADD CONSTRAINT fk_equipment_lab_assistant FOREIGN KEY (lab_assistant_id) REFERENCES users("userId") ON DELETE SET NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve equipment records.');
  }
}
