import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Admin } from './admin/entities/admin.entity.js';
import { AuditLog } from './audit/entities/audit-log.entity.js';
import { Booking } from './bookings/entities/booking.entity.js';
import { ChemicalEntity } from './chemicals/entities/chemical.entity.js';
import { ChemicalHazardTagEntity } from './chemicals/entities/chemical-hazard-tag.entity.js';
import { Equipment } from './equipments/entities/equipment.entity.js';
import { Group } from './groups/entities/group.entity.js';
import { Membership } from './groups/entities/membership.entity.js';
import { SafetyCompatibilityMigration1732650000000 } from './migrations/1732650000000-safety-compatibility.js';
import { SeedSafetyRulesMigration1732650000001 } from './migrations/1732650000001-seed-safety-rules.js';
import { AddSafetyForeignKeysMigration1798480000000 } from './migrations/1798480000000-add-safety-foreign-keys.js';
import { InitialApplicationSchemaMigration1798479999999 } from './migrations/1798479999999-initial-application-schema.js';
import { ChemicalPairOverrideEntity } from './safety/entities/chemical-pair-override.entity.js';
import { HazardTagEntity } from './safety/entities/hazard-tag.entity.js';
import { IncompatibilityRuleEntity } from './safety/entities/incompatibility-rule.entity.js';
import { SafetyOverrideLogEntity } from './safety/entities/safety-override-log.entity.js';
import { StorageItemEntity } from './safety/entities/storage-item.entity.js';
import { ShelvesEntity } from './storage/entities/shelves.entity.js';
import { StorageEntity } from './storage/entities/storage.entity.js';
import { Slot } from './slots/entities/slot.entity.js';
import { User } from './users/entities/user.entity.js';

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const port = Number(process.env.DB_PORT ?? 5432);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.');
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: requiredEnvironmentVariable('DB_HOST'),
  port,
  username: requiredEnvironmentVariable('DB_USERNAME'),
  password: process.env.DB_PASSWORD,
  database: requiredEnvironmentVariable('DB_NAME'),
  entities: [
    Admin,
    AuditLog,
    Booking,
    ChemicalEntity,
    ChemicalHazardTagEntity,
    ChemicalPairOverrideEntity,
    Equipment,
    Group,
    HazardTagEntity,
    IncompatibilityRuleEntity,
    Membership,
    SafetyOverrideLogEntity,
    ShelvesEntity,
    Slot,
    StorageEntity,
    StorageItemEntity,
    User,
  ],
  migrations: [
    SafetyCompatibilityMigration1732650000000,
    SeedSafetyRulesMigration1732650000001,
    InitialApplicationSchemaMigration1798479999999,
    AddSafetyForeignKeysMigration1798480000000,
  ],
  synchronize: false,
});
