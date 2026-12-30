import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMemberVerificationAuth1798480000002 implements MigrationInterface {
  name = 'AddMemberVerificationAuth1798480000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE public.member_profiles_verificationstatus_enum AS ENUM (
        'UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN "googleSubject" varchar,
      ADD CONSTRAINT uq_users_google_subject UNIQUE ("googleSubject")
    `);
    await queryRunner.query(`
      CREATE TABLE member_profiles (
        id SERIAL PRIMARY KEY,
        "userId" varchar NOT NULL UNIQUE,
        "dateOfBirth" date,
        "guardianName" varchar(100),
        "guardianEmail" varchar(150),
        "guardianConsentAt" timestamptz,
        "verificationStatus" public.member_profiles_verificationstatus_enum
          NOT NULL DEFAULT 'UNVERIFIED',
        "rejectionReason" text,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_member_profiles_user
          FOREIGN KEY ("userId") REFERENCES users ("userId")
          ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      INSERT INTO member_profiles ("userId")
      SELECT "userId" FROM users WHERE role = 'MEMBER'
    `);
    await queryRunner.query(`
      CREATE TABLE verification_documents (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar NOT NULL,
        "documentType" varchar(80) NOT NULL,
        "storageKey" varchar NOT NULL UNIQUE,
        "originalFileName" varchar(255) NOT NULL,
        "mimeType" varchar(100) NOT NULL,
        "sizeBytes" integer NOT NULL,
        "validUntil" date,
        "reviewedBy" varchar,
        "reviewedAt" timestamptz,
        "reviewReason" text,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_verification_documents_user
          FOREIGN KEY ("userId") REFERENCES users ("userId")
          ON DELETE RESTRICT
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM verification_documents)
          OR EXISTS (SELECT 1 FROM member_profiles)
          OR EXISTS (SELECT 1 FROM users WHERE "googleSubject" IS NOT NULL)
        THEN
          RAISE EXCEPTION
            'Cannot roll back member verification while member data exists; back up and remove it only after explicit approval.';
        END IF;
      END $$
    `);
    await queryRunner.query('DROP TABLE verification_documents');
    await queryRunner.query('DROP TABLE member_profiles');
    await queryRunner.query(`
      ALTER TABLE users
      DROP CONSTRAINT uq_users_google_subject,
      DROP COLUMN "googleSubject"
    `);
    await queryRunner.query(
      'DROP TYPE public.member_profiles_verificationstatus_enum',
    );
  }
}
