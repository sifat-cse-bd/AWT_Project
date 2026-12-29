import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSafetyForeignKeysMigration1798480000000 implements MigrationInterface {
  name = 'AddSafetyForeignKeysMigration1798480000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.safety_override_logs_severity_enum
          AS ENUM ('SAFE', 'CAUTION', 'DANGER', 'CRITICAL_BLOCK');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.safety_override_logs_hazard_category_enum
          AS ENUM ('TOXIC_GAS', 'FIRE_EXPLOSION', 'VIOLENT_EXOTHERMIC', 'CORROSION', 'GENERAL');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE safety_override_logs
        ALTER COLUMN severity TYPE public.safety_override_logs_severity_enum
          USING severity::text::public.safety_override_logs_severity_enum,
        ALTER COLUMN hazard_category TYPE public.safety_override_logs_hazard_category_enum
          USING hazard_category::text::public.safety_override_logs_hazard_category_enum
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_chemical_hazard_tags_chemical') THEN
          ALTER TABLE chemical_hazard_tags
            ADD CONSTRAINT fk_chemical_hazard_tags_chemical
            FOREIGN KEY (chemical_id) REFERENCES chemicals (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_chemical_hazard_tags_tag') THEN
          ALTER TABLE chemical_hazard_tags
            ADD CONSTRAINT fk_chemical_hazard_tags_tag
            FOREIGN KEY (hazard_tag_id) REFERENCES hazard_tags (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_incompatibility_rules_tag_a') THEN
          ALTER TABLE incompatibility_rules
            ADD CONSTRAINT fk_incompatibility_rules_tag_a
            FOREIGN KEY (tag_a_id) REFERENCES hazard_tags (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_incompatibility_rules_tag_b') THEN
          ALTER TABLE incompatibility_rules
            ADD CONSTRAINT fk_incompatibility_rules_tag_b
            FOREIGN KEY (tag_b_id) REFERENCES hazard_tags (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_pair_overrides_chemical_a') THEN
          ALTER TABLE chemical_pair_overrides
            ADD CONSTRAINT fk_pair_overrides_chemical_a
            FOREIGN KEY (chemical_a_id) REFERENCES chemicals (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_pair_overrides_chemical_b') THEN
          ALTER TABLE chemical_pair_overrides
            ADD CONSTRAINT fk_pair_overrides_chemical_b
            FOREIGN KEY (chemical_b_id) REFERENCES chemicals (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_storage_items_chemical') THEN
          ALTER TABLE storage_items
            ADD CONSTRAINT fk_storage_items_chemical
            FOREIGN KEY (chemical_id) REFERENCES chemicals (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_storage_items_location') THEN
          ALTER TABLE storage_items
            ADD CONSTRAINT fk_storage_items_location
            FOREIGN KEY (location_id) REFERENCES storages (id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_storage_items_shelf') THEN
          ALTER TABLE storage_items
            ADD CONSTRAINT fk_storage_items_shelf
            FOREIGN KEY (shelf_id) REFERENCES shelves (id) ON DELETE SET NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_chemical_hazard_tags_hazard_tag_id ON chemical_hazard_tags (hazard_tag_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_incompatibility_rules_tag_b_id ON incompatibility_rules (tag_b_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_pair_overrides_chemical_b_id ON chemical_pair_overrides (chemical_b_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_storage_items_location_id ON storage_items (location_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_storage_items_shelf_id ON storage_items (shelf_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_storage_items_shelf_id');
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_storage_items_location_id',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_pair_overrides_chemical_b_id',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_incompatibility_rules_tag_b_id',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_chemical_hazard_tags_hazard_tag_id',
    );
    await queryRunner.query(`
      ALTER TABLE storage_items
        DROP CONSTRAINT IF EXISTS fk_storage_items_shelf,
        DROP CONSTRAINT IF EXISTS fk_storage_items_location,
        DROP CONSTRAINT IF EXISTS fk_storage_items_chemical
    `);
    await queryRunner.query(`
      ALTER TABLE chemical_pair_overrides
        DROP CONSTRAINT IF EXISTS fk_pair_overrides_chemical_b,
        DROP CONSTRAINT IF EXISTS fk_pair_overrides_chemical_a
    `);
    await queryRunner.query(`
      ALTER TABLE incompatibility_rules
        DROP CONSTRAINT IF EXISTS fk_incompatibility_rules_tag_b,
        DROP CONSTRAINT IF EXISTS fk_incompatibility_rules_tag_a
    `);
    await queryRunner.query(`
      ALTER TABLE chemical_hazard_tags
        DROP CONSTRAINT IF EXISTS fk_chemical_hazard_tags_tag,
        DROP CONSTRAINT IF EXISTS fk_chemical_hazard_tags_chemical
    `);
    await queryRunner.query(`
      ALTER TABLE safety_override_logs
        ALTER COLUMN severity TYPE varchar(32) USING severity::text,
        ALTER COLUMN hazard_category TYPE varchar(32) USING hazard_category::text
    `);
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.safety_override_logs_hazard_category_enum',
    );
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.safety_override_logs_severity_enum',
    );
  }
}
