import { MigrationInterface, QueryRunner } from 'typeorm';

export class CatalogItemImages1798480000007 implements MigrationInterface {
  name = 'CatalogItemImages1798480000007';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE item_images (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      chemical_id varchar(50) REFERENCES chemicals(id) ON DELETE CASCADE,
      equipment_id integer REFERENCES equipments("equipId") ON DELETE CASCADE,
      storage_key varchar(500) NOT NULL UNIQUE,
      mime_type varchar(80) NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
      original_name varchar(255) NOT NULL,
      is_cover boolean NOT NULL DEFAULT false,
      sort_order integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT ck_item_images_one_owner CHECK ((chemical_id IS NOT NULL)::integer + (equipment_id IS NOT NULL)::integer = 1)
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX uq_item_images_chemical_cover ON item_images(chemical_id) WHERE chemical_id IS NOT NULL AND is_cover');
    await queryRunner.query('CREATE UNIQUE INDEX uq_item_images_equipment_cover ON item_images(equipment_id) WHERE equipment_id IS NOT NULL AND is_cover');
    await queryRunner.query('CREATE INDEX ix_item_images_chemical_sort ON item_images(chemical_id, sort_order)');
    await queryRunner.query('CREATE INDEX ix_item_images_equipment_sort ON item_images(equipment_id, sort_order)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is intentionally irreversible to preserve catalog images.');
  }
}
