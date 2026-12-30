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
import { MigrateStudentsToMembers1798480000001 } from './migrations/1798480000001-migrate-students-to-members.js';
import { AddMemberVerificationAuth1798480000002 } from './migrations/1798480000002-add-member-verification-auth.js';
import { ChemicalContainersStockLedger1798480000003 } from './migrations/1798480000003-chemical-containers-stock-ledger.js';
import { EquipmentRolesStatus1798480000004 } from './migrations/1798480000004-equipment-roles-status.js';
import { BookingWorkflow1798480000005 } from './migrations/1798480000005-booking-workflow.js';
import { AiRiskAssessments1798480000006 } from './migrations/1798480000006-ai-risk-assessments.js';
import { CatalogItemImages1798480000007 } from './migrations/1798480000007-catalog-item-images.js';
import { StorageHierarchyAndSlotRoom1798480000008 } from './migrations/1798480000008-storage-hierarchy-and-slot-room.js';
import { BookingResourceReservations1798480000009 } from './migrations/1798480000009-booking-resource-reservations.js';
import { EquipmentUnitsMaintenance1798480000010 } from './migrations/1798480000010-equipment-units-maintenance.js';
import { BookingCheckInCompletion1798480000011 } from './migrations/1798480000011-booking-checkin-completion.js';
import { EquipmentUnitUsage1798480000012 } from './migrations/1798480000012-equipment-unit-usage.js';
import { ChemicalSoftDelete1798480000013 } from './migrations/1798480000013-chemical-soft-delete.js';
import { ChemicalPairOverrideEntity } from './safety/entities/chemical-pair-override.entity.js';
import { HazardTagEntity } from './safety/entities/hazard-tag.entity.js';
import { IncompatibilityRuleEntity } from './safety/entities/incompatibility-rule.entity.js';
import { SafetyOverrideLogEntity } from './safety/entities/safety-override-log.entity.js';
import { StorageItemEntity } from './safety/entities/storage-item.entity.js';
import { ChemicalContainer } from './inventory/entities/container.entity.js';
import { StockTransaction } from './inventory/entities/stock-transaction.entity.js';
import { RiskAssessment } from './ai-risk/entities/risk-assessment.entity.js';
import { ItemImage } from './catalog-media/entities/item-image.entity.js';
import { BookingReservation } from './bookings/entities/booking-reservation.entity.js';
import { EquipmentUnit } from './equipments/entities/equipment-unit.entity.js';
import { EquipmentMaintenanceRecord } from './equipments/entities/maintenance-record.entity.js';
import { EquipmentUnitUsage } from './equipments/entities/equipment-unit-usage.entity.js';
import { ShelvesEntity } from './storage/entities/shelves.entity.js';
import { StorageEntity } from './storage/entities/storage.entity.js';
import { Slot } from './slots/entities/slot.entity.js';
import { User } from './users/entities/user.entity.js';
import { MemberProfile } from './users/entities/member-profile.entity.js';
import { VerificationDocument } from './users/entities/verification-document.entity.js';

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
    BookingReservation,
    ChemicalEntity,
    ChemicalContainer,
    ItemImage,
    RiskAssessment,
    ChemicalHazardTagEntity,
    ChemicalPairOverrideEntity,
    Equipment,
    EquipmentUnit,
    EquipmentMaintenanceRecord,
    EquipmentUnitUsage,
    Group,
    HazardTagEntity,
    IncompatibilityRuleEntity,
    MemberProfile,
    Membership,
    SafetyOverrideLogEntity,
    ShelvesEntity,
    Slot,
    StorageEntity,
    StorageItemEntity,
    StockTransaction,
    User,
    VerificationDocument,
  ],
  migrations: [
    SafetyCompatibilityMigration1732650000000,
    SeedSafetyRulesMigration1732650000001,
    InitialApplicationSchemaMigration1798479999999,
    AddSafetyForeignKeysMigration1798480000000,
    MigrateStudentsToMembers1798480000001,
    AddMemberVerificationAuth1798480000002,
    ChemicalContainersStockLedger1798480000003,
    EquipmentRolesStatus1798480000004,
    BookingWorkflow1798480000005,
    AiRiskAssessments1798480000006,
    CatalogItemImages1798480000007,
    StorageHierarchyAndSlotRoom1798480000008,
    BookingResourceReservations1798480000009,
    EquipmentUnitsMaintenance1798480000010,
    BookingCheckInCompletion1798480000011,
    EquipmentUnitUsage1798480000012,
    ChemicalSoftDelete1798480000013,
  ],
  synchronize: false,
});
