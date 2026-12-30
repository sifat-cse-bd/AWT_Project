import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service.js';
import { BookingsController } from './bookings.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from './entities/booking.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Group } from '../groups/entities/group.entity.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AuditModule } from '../audit/audit.module.js';
import { CompatibilityModule } from '../safety/compatibility.module.js';
import { BookingReservation } from './entities/booking-reservation.entity.js';
import { ChemicalContainer } from '../inventory/entities/container.entity.js';
import { Equipment } from '../equipments/entities/equipment.entity.js';

@Module({
  imports: [AuditModule, CompatibilityModule, TypeOrmModule.forFeature([Booking, User, Group, BookingReservation, ChemicalContainer, Equipment])],
  controllers: [BookingsController],
  providers: [BookingsService, JwtAuthGuard, RolesGuard],
})
export class BookingsModule {}
