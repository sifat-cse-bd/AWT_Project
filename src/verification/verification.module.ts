import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module.js';
import { FileStorageModule } from '../file-storage/file-storage.module.js';
import { MemberProfile } from '../users/entities/member-profile.entity.js';
import { User } from '../users/entities/user.entity.js';
import { VerificationDocument } from '../users/entities/verification-document.entity.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, MemberProfile, VerificationDocument]),
    AuditModule,
    FileStorageModule,
  ],
  controllers: [VerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
