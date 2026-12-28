import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialApplicationSchemaMigration1798479999999 implements MigrationInterface {
  name = 'InitialApplicationSchemaMigration1798479999999';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.users_role_enum AS ENUM ('MANAGER', 'LAB_ASSISTANT', 'STUDENT');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.chemicals_physical_state_enum AS ENUM ('LIQUID', 'SOLID', 'GAS');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.chemicals_storage_category_enum AS ENUM (
          'FLAMMABLE', 'ACID', 'OXIDIZING_ACID', 'BASE', 'OXIDIZER',
          'TOXIC', 'GENERAL', 'WATER_REACTIVE', 'COMPRESSED_GAS'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.chemicals_unit_enum AS ENUM (
          'ml', 'L', 'uL', 'mg', 'g', 'kg', 'mol', 'mmol', 'ppm'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.chemicals_stock_status_enum AS ENUM (
          'AVAILABLE', 'LOW_STOCK', 'OUT_OF_STOCK'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.storages_type_enum AS ENUM (
          'CABINET', 'OPEN_RACK', 'FRIDGE', 'EXPLOSION_FRIDGE',
          'FREEZER', 'DESICCATOR', 'FUME_HOOD', 'GAS_RACK'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.storages_lightCondition_enum AS ENUM ('LIGHT', 'DARK');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.slots_status_enum AS ENUM (
          'FREE', 'BOOKED', 'CANCELLED', 'POSTPONED', 'ACTIVE', 'FINISHED'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS admins (
        "adminId" varchar(20) PRIMARY KEY,
        name varchar NOT NULL,
        email varchar NOT NULL UNIQUE,
        "passwordHash" varchar NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        "userId" varchar NOT NULL UNIQUE,
        name varchar NOT NULL,
        email varchar NOT NULL UNIQUE,
        "passwordHash" varchar NOT NULL,
        role public.users_role_enum NOT NULL DEFAULT 'STUDENT',
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp,
        "adminId" varchar(20),
        CONSTRAINT fk_users_admin
          FOREIGN KEY ("adminId") REFERENCES admins ("adminId")
          ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS groups (
        "groupId" varchar(60) PRIMARY KEY,
        name varchar NOT NULL UNIQUE,
        "createdBy" varchar,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp,
        CONSTRAINT fk_groups_created_by
          FOREIGN KEY ("createdBy") REFERENCES users ("userId")
          ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS memberships (
        "membershipId" SERIAL PRIMARY KEY,
        "groupId" varchar(60) NOT NULL,
        "userId" varchar NOT NULL,
        CONSTRAINT uq_memberships_group_user UNIQUE ("groupId", "userId"),
        CONSTRAINT fk_memberships_group
          FOREIGN KEY ("groupId") REFERENCES groups ("groupId")
          ON DELETE CASCADE,
        CONSTRAINT fk_memberships_user
          FOREIGN KEY ("userId") REFERENCES users ("userId")
          ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        "bookingId" SERIAL PRIMARY KEY,
        title varchar(500) NOT NULL,
        "groupName" varchar NOT NULL UNIQUE,
        "userId" varchar,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "cancelAt" timestamptz,
        CONSTRAINT fk_bookings_group
          FOREIGN KEY ("groupName") REFERENCES groups (name)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_bookings_manager
          FOREIGN KEY ("userId") REFERENCES users ("userId")
          ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS slots (
        id SERIAL PRIMARY KEY,
        "startingTime" time NOT NULL,
        "endingTime" time NOT NULL,
        day varchar,
        date date,
        "maxCapacity" integer NOT NULL DEFAULT 0,
        "countCapacity" integer NOT NULL DEFAULT 0,
        status public.slots_status_enum NOT NULL DEFAULT 'FREE',
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp,
        "bookingId" integer,
        "adminId" varchar(20),
        CONSTRAINT fk_slots_booking
          FOREIGN KEY ("bookingId") REFERENCES bookings ("bookingId")
          ON DELETE SET NULL,
        CONSTRAINT fk_slots_admin
          FOREIGN KEY ("adminId") REFERENCES admins ("adminId")
          ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        action varchar(100) NOT NULL,
        "performedBy" varchar(50) NOT NULL,
        "targetId" varchar(50),
        details jsonb,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz,
        "deletedAt" timestamptz,
        "cancelAt" timestamptz,
        "approvedAt" timestamptz
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS equipments (
        "equipId" SERIAL PRIMARY KEY,
        name varchar NOT NULL,
        description varchar NOT NULL,
        "totalQty" integer NOT NULL,
        availability integer NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chemicals (
        id varchar(50) PRIMARY KEY,
        name varchar(255) NOT NULL,
        synonyms jsonb NOT NULL DEFAULT '[]'::jsonb,
        cas_number varchar(100) UNIQUE,
        chemical_formula varchar(100),
        concentration varchar(100),
        sds_summary text,
        hazard_data_verified boolean NOT NULL DEFAULT false,
        physical_state public.chemicals_physical_state_enum NOT NULL,
        storage_category public.chemicals_storage_category_enum NOT NULL,
        light_sensitive boolean NOT NULL DEFAULT false,
        min_temp_req numeric(6, 2),
        max_temp_req numeric(6, 2),
        unit public.chemicals_unit_enum NOT NULL,
        min_threshold numeric(12, 2) NOT NULL,
        total_stock_volume numeric(12, 2) NOT NULL,
        stock_status public.chemicals_stock_status_enum NOT NULL,
        description varchar(500)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS storages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar NOT NULL UNIQUE,
        name varchar NOT NULL,
        "shelfNumber" integer NOT NULL,
        type public.storages_type_enum NOT NULL,
        cabinet_type varchar(32),
        "lightCondition" public.storages_lightCondition_enum NOT NULL,
        "minTemp" double precision,
        "maxTemp" double precision,
        description text,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS shelves (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "shelfCode" varchar NOT NULL UNIQUE,
        "shelfNumber" integer NOT NULL,
        "currentProductCount" integer NOT NULL DEFAULT 0,
        "hasSpace" boolean NOT NULL DEFAULT true,
        "hasSpillTray" boolean NOT NULL DEFAULT false,
        description text,
        "storageId" uuid NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        "deletedAt" timestamp,
        CONSTRAINT fk_shelves_storage
          FOREIGN KEY ("storageId") REFERENCES storages (id)
          ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS equipments CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS audit_logs CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS slots CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS bookings CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS memberships CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS groups CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS shelves CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS storages CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS chemicals CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS users CASCADE');
    await queryRunner.query('DROP TABLE IF EXISTS admins CASCADE');
    await queryRunner.query('DROP TYPE IF EXISTS public.slots_status_enum');
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.storages_lightCondition_enum',
    );
    await queryRunner.query('DROP TYPE IF EXISTS public.storages_type_enum');
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.chemicals_stock_status_enum',
    );
    await queryRunner.query('DROP TYPE IF EXISTS public.chemicals_unit_enum');
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.chemicals_storage_category_enum',
    );
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.chemicals_physical_state_enum',
    );
    await queryRunner.query('DROP TYPE IF EXISTS public.users_role_enum');
  }
}
