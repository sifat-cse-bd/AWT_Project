import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity.js';
import { Admin } from '../admin/entities/admin.entity.js';
import { AuditModule } from '../audit/audit.module.js';
import { MemberProfile } from './entities/member-profile.entity.js';
import { VerificationDocument } from './entities/verification-document.entity.js';

@Module({
  imports: [
    AuditModule,
    TypeOrmModule.forFeature([
      User,
      Admin,
      MemberProfile,
      VerificationDocument,
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
