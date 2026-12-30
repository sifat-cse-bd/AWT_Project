import { MigrationInterface, QueryRunner } from 'typeorm';

export class MigrateStudentsToMembers1798480000001 implements MigrationInterface {
  name = 'MigrateStudentsToMembers1798480000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE public.users_consumertype_enum AS ENUM ('RESEARCHER', 'STUDENT')
    `);
    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN "consumerType" public.users_consumertype_enum
    `);
    await queryRunner.query(`
      UPDATE users
      SET "consumerType" = 'STUDENT'
      WHERE role::text = 'STUDENT'
    `);
    await queryRunner.query(`
      CREATE TYPE public.users_role_enum_new AS ENUM (
        'MANAGER', 'LAB_ASSISTANT', 'MEMBER'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN role DROP DEFAULT
    `);
    await queryRunner.query(`
      ALTER TABLE users
      ALTER COLUMN role TYPE public.users_role_enum_new
      USING (
        CASE
          WHEN role::text = 'STUDENT' THEN 'MEMBER'
          ELSE role::text
        END
      )::public.users_role_enum_new
    `);
    await queryRunner.query('DROP TYPE public.users_role_enum');
    await queryRunner.query(`
      ALTER TYPE public.users_role_enum_new RENAME TO users_role_enum
    `);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN role SET DEFAULT 'MEMBER'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE public.users_role_enum_old AS ENUM (
        'MANAGER', 'LAB_ASSISTANT', 'STUDENT'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN role DROP DEFAULT
    `);
    await queryRunner.query(`
      ALTER TABLE users
      ALTER COLUMN role TYPE public.users_role_enum_old
      USING (
        CASE
          WHEN role::text = 'MEMBER' THEN 'STUDENT'
          ELSE role::text
        END
      )::public.users_role_enum_old
    `);
    await queryRunner.query('DROP TYPE public.users_role_enum');
    await queryRunner.query(`
      ALTER TYPE public.users_role_enum_old RENAME TO users_role_enum
    `);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN role SET DEFAULT 'STUDENT'
    `);
  }
}
