import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { Group } from '../groups/entities/group.entity.js';
import { VerificationStatus } from '../users/entities/member-profile.entity.js';
import { User, UserRole } from '../users/entities/user.entity.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { Booking } from './entities/booking.entity.js';
import { BookingsService } from './bookings.service.js';

describe('BookingsService', () => {
  it('does not allow a member without verified status to book', async () => {
    const usersRepository = {
      findOne: vi.fn().mockResolvedValue({
        memberProfile: {
          verificationStatus: VerificationStatus.UNVERIFIED,
        },
      }),
    };
    const service = new BookingsService(
      {} as unknown as Repository<Booking>,
      usersRepository as unknown as Repository<User>,
      {} as unknown as Repository<Group>,
      {} as unknown as AuditService,
    );
    const actor: AuthUser = {
      userId: 'MBR-001',
      role: UserRole.MEMBER,
      accountType: 'USER',
    };

    await expect(
      service.create({} as CreateBookingDto, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not allow a member with no profile to book', async () => {
    const usersRepository = {
      findOne: vi.fn().mockResolvedValue(null),
    };
    const service = new BookingsService(
      {} as unknown as Repository<Booking>,
      usersRepository as unknown as Repository<User>,
      {} as unknown as Repository<Group>,
      {} as unknown as AuditService,
    );
    const actor: AuthUser = {
      userId: 'MBR-001',
      role: UserRole.MEMBER,
      accountType: 'USER',
    };

    await expect(
      service.create({} as CreateBookingDto, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
