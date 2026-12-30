import { MigrationInterface, QueryRunner } from 'typeorm';

export class ChemicalContainersStockLedger1798480000003 implements MigrationInterface {
  name = 'ChemicalContainersStockLedger1798480000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE chemical_containers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chemical_id varchar(50) NOT NULL REFERENCES chemicals(id) ON DELETE RESTRICT,
        quantity numeric(14,3) NOT NULL CHECK (quantity >= 0),
        unit varchar(16) NOT NULL,
        batch_number varchar(120),
        expires_on date,
        location_id uuid NOT NULL REFERENCES storages(id) ON DELETE RESTRICT,
        shelf_id uuid REFERENCES shelves(id) ON DELETE SET NULL,
        qr_code varchar(64) NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TYPE stock_transactions_type_enum AS ENUM ('RECEIVE', 'MOVE', 'ISSUE', 'RETURN', 'WASTE', 'ADJUST')
    `);
    await queryRunner.query(`
      CREATE TABLE stock_transactions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        container_id uuid NOT NULL REFERENCES chemical_containers(id) ON DELETE RESTRICT,
        type stock_transactions_type_enum NOT NULL,
        quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
        quantity_before numeric(14,3) NOT NULL CHECK (quantity_before >= 0),
        quantity_after numeric(14,3) NOT NULL CHECK (quantity_after >= 0),
        from_location_id uuid REFERENCES storages(id) ON DELETE RESTRICT,
        to_location_id uuid REFERENCES storages(id) ON DELETE RESTRICT,
        performed_by varchar(100) NOT NULL,
        reason text NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query('CREATE INDEX ix_chemical_containers_chemical_id ON chemical_containers(chemical_id)');
    await queryRunner.query('CREATE INDEX ix_chemical_containers_location_id ON chemical_containers(location_id)');
    await queryRunner.query('CREATE INDEX ix_stock_transactions_container_created ON stock_transactions(container_id, created_at DESC)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    void queryRunner;
    throw new Error('This migration is irreversible because it contains stock history.');
  }
}
