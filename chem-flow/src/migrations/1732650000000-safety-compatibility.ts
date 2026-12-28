import { MigrationInterface, QueryRunner } from 'typeorm';

export class SafetyCompatibilityMigration1732650000000 implements MigrationInterface {
  name = 'SafetyCompatibilityMigration1732650000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE IF EXISTS chemicals
        ADD COLUMN IF NOT EXISTS synonyms jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS chemical_formula varchar(100),
        ADD COLUMN IF NOT EXISTS concentration varchar(100),
        ADD COLUMN IF NOT EXISTS sds_summary text,
        ADD COLUMN IF NOT EXISTS hazard_data_verified boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      ALTER TABLE IF EXISTS storages
        ADD COLUMN IF NOT EXISTS cabinet_type varchar(32)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS hazard_tags (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(64) NOT NULL UNIQUE,
        name varchar(128) NOT NULL,
        description text
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chemical_hazard_tags (
        chemical_id varchar(50) NOT NULL,
        hazard_tag_id uuid NOT NULL,
        PRIMARY KEY (chemical_id, hazard_tag_id)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS incompatibility_rules (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tag_a_id uuid NOT NULL,
        tag_b_id uuid NOT NULL,
        severity varchar(32) NOT NULL,
        hazard_category varchar(32) NOT NULL,
        reaction_summary text NOT NULL,
        storage_recommendation text NOT NULL,
        CONSTRAINT uq_incompatibility_rule_tags UNIQUE (tag_a_id, tag_b_id)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chemical_pair_overrides (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chemical_a_id varchar(50) NOT NULL,
        chemical_b_id varchar(50) NOT NULL,
        severity varchar(32) NOT NULL,
        reason text NOT NULL,
        recommendation text NOT NULL,
        CONSTRAINT uq_chemical_pair_override UNIQUE (chemical_a_id, chemical_b_id)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS storage_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chemical_id varchar(50) NOT NULL,
        location_id uuid NOT NULL,
        shelf_id uuid,
        quantity numeric(12, 3),
        quantity_unit varchar(16)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS safety_override_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chemical_a_id varchar(50),
        chemical_b_id varchar(50),
        location_id uuid,
        user_id varchar(100),
        event_type varchar(16) NOT NULL DEFAULT 'WARNING',
        severity varchar(32) NOT NULL,
        hazard_category varchar(32) NOT NULL,
        reason text NOT NULL,
        recommendation text,
        override_reason text,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS safety_override_logs');
    await queryRunner.query('DROP TABLE IF EXISTS storage_items');
    await queryRunner.query('DROP TABLE IF EXISTS chemical_pair_overrides');
    await queryRunner.query('DROP TABLE IF EXISTS incompatibility_rules');
    await queryRunner.query('DROP TABLE IF EXISTS chemical_hazard_tags');
    await queryRunner.query('DROP TABLE IF EXISTS hazard_tags');
    await queryRunner.query(
      'ALTER TABLE IF EXISTS storages DROP COLUMN IF EXISTS cabinet_type',
    );
    await queryRunner.query(`
      ALTER TABLE IF EXISTS chemicals
        DROP COLUMN IF EXISTS synonyms,
        DROP COLUMN IF EXISTS chemical_formula,
        DROP COLUMN IF EXISTS concentration,
        DROP COLUMN IF EXISTS sds_summary,
        DROP COLUMN IF EXISTS hazard_data_verified
    `);
  }
}

export { SafetyCompatibilityMigration1732650000000 as SafetyCompatibilityMigration };
