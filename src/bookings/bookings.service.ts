import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
    Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.js';
import { Group } from '../groups/entities/group.entity.js';
import { User, UserRole } from '../users/entities/user.entity.js';
import { VerificationStatus } from '../users/entities/member-profile.entity.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import { Booking } from './entities/booking.entity.js';
import { AuditService } from '../audit/audit.service.js';
import { Slot, SlotStatus } from '../slots/entities/slot.entity.js';
import { BookingStatus } from './entities/booking-status.enum.js';
import { CompatibilityEngineService } from '../safety/compatibility-engine.service.js';
import { CompatibilitySeverity } from '../safety/enums/compatibility.enum.js';
import { ChemicalContainer } from '../inventory/entities/container.entity.js';
import { BookingReservation, ReservationStatus } from './entities/booking-reservation.entity.js';
import { Equipment, EquipmentStatus } from '../equipments/entities/equipment.entity.js';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { StockTransaction } from '../inventory/entities/stock-transaction.entity.js';
import { StockTransactionType } from '../inventory/enums/stock-transaction-type.enum.js';
import { CompleteBookingDto } from './dto/complete-booking.dto.js';
import { EquipmentUnitUsage } from '../equipments/entities/equipment-unit-usage.entity.js';

@Injectable()
export class BookingsService {
    constructor(
        @InjectRepository(Booking)//booking repository injection
        private readonly bookingsRepo: Repository<Booking>,//works with the booking entity
        @InjectRepository(User)
        private readonly usersRepo: Repository<User>,
        @InjectRepository(Group)
        private readonly groupsRepo: Repository<Group>,
        private readonly auditService: AuditService,//audit log service injection
        @Optional() private readonly compatibility?: CompatibilityEngineService,
    ) {}

    async create(dto: CreateBookingDto, actor: AuthUser) {
        if (actor.accountType !== 'USER' || actor.role !== UserRole.MEMBER) {
            throw new ForbiddenException('Only authenticated members can request bookings');
        }

        const member = await this.usersRepo.findOne({
            where: { userId: actor.userId, isActive: true },
            relations: { memberProfile: true },
        });
        if (
            !member?.memberProfile ||
            member.memberProfile.verificationStatus !== VerificationStatus.VERIFIED
        ) {
            throw new ForbiddenException(
                'Member verification must be complete before requesting a booking.',
            );
        }
        if (!dto.agreementAccepted) {
            throw new BadRequestException('The current lab responsibility agreement must be accepted.');
        }
        const participantIds = [...new Set([actor.userId, ...(dto.teamMemberIds ?? [])])];
        if (participantIds.length > 5) throw new BadRequestException('A booking team may contain at most five members.');
        const participants = await this.usersRepo.find({
            where: participantIds.map((userId) => ({ userId, isActive: true })),
            relations: { memberProfile: true },
        });
        if (participants.length !== participantIds.length || participants.some((user) =>
            user.role !== UserRole.MEMBER || user.memberProfile?.verificationStatus !== VerificationStatus.VERIFIED)) {
            throw new ForbiddenException('Every booking participant must be an active, verified member.');
        }
        if (dto.slotId !== undefined) {
            const slot = await this.bookingsRepo.manager.getRepository(Slot).findOne({ where: { id: dto.slotId } });
            if (!slot || slot.status !== SlotStatus.FREE || slot.maxCapacity < 1) {
                throw new ConflictException('The requested slot is unavailable.');
            }
        }
        const chemicalIds = [...new Set((dto.chemicals ?? []).map((request) => request.chemicalId))].sort();
        const chemicalRepo = this.bookingsRepo.manager.getRepository(ChemicalEntity);
        for (const chemicalId of chemicalIds) {
            const chemical = await chemicalRepo.findOne({ where: { id: chemicalId } });
            if (!chemical) throw new NotFoundException(`Chemical ${chemicalId} was not found.`);
            if ((dto.chemicals ?? []).filter((request) => request.chemicalId === chemicalId)
                .some((request) => request.unit !== chemical.unit)) {
                throw new BadRequestException(`Requested stock unit does not match ${chemicalId}.`);
            }
        }
        if (this.compatibility) {
            for (let left = 0; left < chemicalIds.length; left += 1) {
                for (let right = left + 1; right < chemicalIds.length; right += 1) {
                    const result = await this.compatibility.checkPairCompatibility(chemicalIds[left], chemicalIds[right]);
                    if (result.highestSeverity === CompatibilitySeverity.CRITICAL_BLOCK) {
                        throw new ConflictException({ message: 'The requested chemicals are blocked as a booking combination.', safetyCheck: result });
                    }
                }
            }
        }

        const group = await this.findGroup(dto.groupName);
        if (!this.isGroupMember(group, actor.userId)) {
            throw new ForbiddenException('Only a group member can request a booking for this group');
        }

        const existingBooking = await this.bookingsRepo
            .createQueryBuilder('booking')
            .innerJoin('booking.group', 'group')
            .where('group.name = :groupName', { groupName: dto.groupName })
            .getOne();
        if (existingBooking) {
            throw new ConflictException('This group already has a booking request');
        }

        // Create the booking and its audit record atomically.
        const bookingId = await this.bookingsRepo.manager.transaction(async (manager) => {
            const insertResult = await manager
                .getRepository(Booking)
                .createQueryBuilder()
                .insert()
                .into(Booking)
                .values({
                    title: dto.title,
                    group,
                    manager: null,
                    cancelAt: null,
                    status: BookingStatus.SUBMITTED,
                    purpose: dto.purpose,
                    procedure: dto.procedure,
                    temperatureC: dto.temperatureC?.toFixed(2) ?? null,
                    pressureKpa: dto.pressureKpa?.toFixed(2) ?? null,
                    emergencyContact: dto.emergencyContact,
                    teamMemberIds: participantIds,
                    requestedSlotId: dto.slotId ?? null,
                    agreementVersion: 'PLACEHOLDER-LEGAL-REVIEW',
                    agreementAcceptedAt: new Date(),
                    rejectionReason: null,
                    chemicalRequests: dto.chemicals ?? [],
                    equipmentRequests: dto.equipment ?? [],
                })
                .returning(['bookingId'])
                .execute();
            const insertedBookingId = insertResult.identifiers[0]?.bookingId;
            if (insertedBookingId === undefined) {
                throw new InternalServerErrorException('Booking ID was not returned');
            }

            await this.auditService.logAction(
                manager,
                'CREATE_BOOKING',
                actor.userId,
                String(insertedBookingId),
                { title: dto.title, groupName: group.name },
                undefined,
            );
            return Number(insertedBookingId);
        });
        const savedBooking = await this.findBooking(bookingId);
        return {
            message: 'Booking request created successfully',
            data: this.toResponse(savedBooking),
        };
    }

    //find all user bookings, if user is admin return all bookings
    async findAll(actor: AuthUser) {
        const query = this.bookingQuery().orderBy('booking.createdAt', 'DESC');

        if (!this.canViewAll(actor)) {
            query.andWhere(
                '(creator.userId = :userId OR member.userId = :userId)',
                { userId: actor.userId },
            );
        }

        const bookings = await query.getMany();
        return {
            message: 'Bookings fetched successfully',
            count: bookings.length,
            data: bookings.map((booking) => this.toResponse(booking)),
        };
    }

    //find a single booking by its ID, ensuring the actor has permission to view it(student,admin)
    async findOne(bookingId: number, actor: AuthUser) {
        const booking = await this.findBooking(bookingId);
        this.ensureCanView(booking, actor);
        return {
            message: 'Booking found successfully',
            data: this.toResponse(booking),
        };
    }

    //updaet title of a booking,(student,admin)
    async update(bookingId: number, dto: UpdateBookingDto, actor: AuthUser) {
        const booking = await this.findBooking(bookingId);
        this.ensureCanManage(booking, actor);
        this.ensureNotCancelled(booking);

        // Keep the booking update and audit record atomic.
        await this.bookingsRepo.manager.transaction(async (manager) => {
            if (dto.title !== undefined) {
                await manager
                    .getRepository(Booking)
                    .createQueryBuilder()
                    .update(Booking)
                    .set({ title: dto.title })
                    .where('"bookingId" = :bookingId', { bookingId })
                    .execute();
            }
            await this.auditService.logAction(
                manager,
                'UPDATE_BOOKING',
                actor.userId,
                bookingId.toString(),
                { oldTitle: booking.title, newTitle: dto.title },
                { updatedAt: new Date() },
            );
        });
        const updatedBooking = await this.findBooking(bookingId);
        return {
            message: 'Booking updated successfully',
            data: this.toResponse(updatedBooking),
        };
    }

    async cancel(bookingId: number, actor: AuthUser) {
        const booking = await this.findBooking(bookingId);
        this.ensureCanManage(booking, actor);
        this.ensureNotCancelled(booking);

        // Keep the cancellation and audit record atomic.
        const cancelAt = new Date();
        await this.bookingsRepo.manager.transaction(async (manager) => {
            const locked = await manager.getRepository(Booking).findOne({
                where: { bookingId }, lock: { mode: 'pessimistic_write' },
            });
            if (!locked) throw new NotFoundException(`Booking ${bookingId} not found`);
            if (![BookingStatus.SUBMITTED, BookingStatus.APPROVED].includes(locked.status)) {
                throw new ConflictException('Only submitted or approved bookings can be cancelled.');
            }
            await this.releaseSlot(manager, locked);
            await this.releaseResources(manager, locked);
            await manager
                .getRepository(Booking)
                .createQueryBuilder()
                .update(Booking)
                .set({ cancelAt })
                .where('"bookingId" = :bookingId', { bookingId })
                .execute();
            await manager.getRepository(Booking).update({ bookingId }, { status: BookingStatus.CANCELLED });
            await this.auditService.logAction(
                manager,
                'CANCEL_BOOKING',
                actor.userId,
                bookingId.toString(),
                { title: booking.title, groupName: booking.groupName },
                { cancelAt },
            );
        });
        const cancelledBooking = await this.findBooking(bookingId);
        return {
            message: 'Booking cancelled successfully',
            data: this.toResponse(cancelledBooking),
        };
    }

    async approve(bookingId: number, actor: AuthUser) {
        if (!this.isStaff(actor)) {
            throw new ForbiddenException('Only authorized staff can approve bookings');
        }
        const approver = actor.accountType === 'USER'
            ? await this.usersRepo.findOne({ where: { userId: actor.userId, isActive: true } })
            : null;
        if (actor.accountType === 'USER' && !approver) throw new ForbiddenException('An active staff account is required.');

        // Keep the approval and audit record atomic.
        await this.bookingsRepo.manager.transaction(async (transactionManager) => {
            const booking = await transactionManager.getRepository(Booking).findOne({
                where: { bookingId }, lock: { mode: 'pessimistic_write' },
            });
            if (!booking) throw new NotFoundException(`Booking ${bookingId} not found`);
            if (booking.status !== BookingStatus.SUBMITTED) {
                throw new ConflictException('Only submitted bookings can be approved.');
            }
            if (booking.requestedSlotId === null) {
                throw new BadRequestException('A slot must be selected before approval.');
            }
            const slot = await transactionManager.getRepository(Slot).findOne({
                where: { id: booking.requestedSlotId }, lock: { mode: 'pessimistic_write' },
            });
            if (!slot || slot.status !== SlotStatus.FREE || slot.countCapacity >= slot.maxCapacity) {
                throw new ConflictException('The selected slot has no available capacity.');
            }
            await this.reserveResources(transactionManager, booking);
            slot.countCapacity += 1;
            if (slot.countCapacity >= slot.maxCapacity) slot.status = SlotStatus.BOOKED;
            await transactionManager.getRepository(Slot).save(slot);
            await transactionManager.getRepository(Booking).update({ bookingId }, {
                userId: approver?.userId ?? null,
                status: BookingStatus.APPROVED,
            });
            await this.auditService.logAction(
                transactionManager,
                'APPROVE_BOOKING',
                actor.userId,
                bookingId.toString(),
                { title: booking.title, approvedBy: actor.userId },
                { approvedAt: new Date() },
            );
        });
        const approvedBooking = await this.findBooking(bookingId);
        return {
            message: 'Booking approved successfully',
            data: this.toResponse(approvedBooking),
        };
    }

    async reject(bookingId: number, reason: string, actor: AuthUser) {
        if (!this.isStaff(actor)) throw new ForbiddenException('Only authorized staff can reject bookings');
        if (!reason?.trim()) throw new BadRequestException('A rejection reason is required.');
        await this.bookingsRepo.manager.transaction(async (manager) => {
            const booking = await manager.getRepository(Booking).findOne({
                where: { bookingId }, lock: { mode: 'pessimistic_write' },
            });
            if (!booking) throw new NotFoundException(`Booking ${bookingId} not found`);
            if (![BookingStatus.SUBMITTED, BookingStatus.APPROVED].includes(booking.status)) {
                throw new ConflictException('Only pending bookings can be rejected.');
            }
            await this.releaseSlot(manager, booking);
            await this.releaseResources(manager, booking);
            await manager.getRepository(Booking).update({ bookingId }, {
                status: BookingStatus.REJECTED, rejectionReason: reason.trim(),
            });
            await this.auditService.logAction(manager, 'REJECT_BOOKING', actor.userId, String(bookingId),
                { reason: reason.trim() }, { updatedAt: new Date() });
        });
        return this.findOne(bookingId, actor);
    }

    async checkIn(bookingId: number, actor: AuthUser) {
        if (!this.isStaff(actor)) throw new ForbiddenException('Only staff can check in a booking.');
        return this.transitionBooking(bookingId, BookingStatus.APPROVED, BookingStatus.CHECKED_IN, actor, 'CHECK_IN_BOOKING');
    }

    async complete(bookingId: number, dto: CompleteBookingDto, actor: AuthUser) {
        if (!this.isStaff(actor)) throw new ForbiddenException('Only staff can complete a booking.');
        await this.bookingsRepo.manager.transaction(async (manager) => {
            const booking = await manager.getRepository(Booking).findOne({
                where: { bookingId }, lock: { mode: 'pessimistic_write' },
            });
            if (!booking) throw new NotFoundException(`Booking ${bookingId} not found`);
            if (booking.status !== BookingStatus.CHECKED_IN) throw new ConflictException('Only checked-in bookings can be completed.');
            const reservations = await manager.getRepository(BookingReservation).createQueryBuilder('reservation')
                .where('reservation.bookingId = :bookingId', { bookingId })
                .andWhere('reservation.status = :status', { status: ReservationStatus.ACTIVE })
                .orderBy('reservation.id', 'ASC').setLock('pessimistic_write').getMany();
            const usedByChemical = new Map<string, number>();
            for (const usage of dto.chemicalsUsed ?? []) {
                usedByChemical.set(usage.chemicalId, (usedByChemical.get(usage.chemicalId) ?? 0) + usage.quantity);
            }
            const reservedByChemical = new Map<string, number>();
            for (const reservation of reservations) {
                if (!reservation.containerId) continue;
                const container = await manager.getRepository(ChemicalContainer).findOne({ where: { id: reservation.containerId } });
                if (!container) throw new ConflictException('A reserved container is no longer available.');
                const chemicalId = container.chemicalId;
                reservedByChemical.set(chemicalId, (reservedByChemical.get(chemicalId) ?? 0) + Number(reservation.quantity));
            }
            for (const [chemicalId, used] of usedByChemical) {
                if (used > (reservedByChemical.get(chemicalId) ?? 0) + 0.0005) {
                    throw new ConflictException(`Reported use exceeds reserved stock for ${chemicalId}.`);
                }
            }
            const remainingUse = new Map(usedByChemical);
            for (const reservation of reservations) {
                if (reservation.containerId) {
                    const currentContainer = await manager.getRepository(ChemicalContainer).findOne({
                        where: { id: reservation.containerId }, lock: { mode: 'pessimistic_write' },
                    });
                    if (!currentContainer) throw new ConflictException('A reserved container is no longer available.');
                    const chemicalId = currentContainer.chemicalId;
                    const used = Math.min(remainingUse.get(chemicalId) ?? 0, Number(reservation.quantity));
                    if (used > 0) {
                        const containerRepo = manager.getRepository(ChemicalContainer);
                        if (Number(currentContainer.quantity) < used) throw new ConflictException('Container stock changed before booking completion.');
                        const before = Number(currentContainer.quantity);
                        currentContainer.quantity = (before - used).toFixed(3);
                        await containerRepo.save(currentContainer);
                        await manager.getRepository(StockTransaction).save({
                            containerId: currentContainer.id, type: StockTransactionType.ISSUE,
                            quantity: used.toFixed(3), quantityBefore: before.toFixed(3), quantityAfter: currentContainer.quantity,
                            fromLocationId: currentContainer.locationId, toLocationId: null,
                            performedBy: actor.userId, reason: `Chemical usage for booking ${bookingId}`,
                            metadata: { bookingId },
                        });
                        remainingUse.set(chemicalId, Number(((remainingUse.get(chemicalId) ?? 0) - used).toFixed(3)));
                    }
                    reservation.status = ReservationStatus.CONSUMED;
                } else if (reservation.equipmentId !== null) {
                    const unitUsageRepo = manager.getRepository(EquipmentUnitUsage);
                    const openUsage = await unitUsageRepo.createQueryBuilder('usage')
                        .innerJoin('usage.equipmentUnit', 'unit')
                        .where('usage.bookingId = :bookingId', { bookingId })
                        .andWhere('unit.equipmentId = :equipmentId', { equipmentId: reservation.equipmentId })
                        .andWhere('usage.returnedAt IS NULL')
                        .getOne();
                    if (openUsage) throw new ConflictException('Return all checked-out equipment before completing the booking.');
                    const usageCount = await unitUsageRepo.createQueryBuilder('usage')
                        .innerJoin('usage.equipmentUnit', 'unit')
                        .where('usage.bookingId = :bookingId', { bookingId })
                        .andWhere('unit.equipmentId = :equipmentId', { equipmentId: reservation.equipmentId })
                        .getCount();
                    const equipment = await manager.getRepository(Equipment).findOne({
                        where: { equipId: reservation.equipmentId }, lock: { mode: 'pessimistic_write' },
                    });
                    if (equipment) {
                        equipment.availability += Math.max(0, Number(reservation.quantity) - usageCount);
                        if (equipment.availability > 0 && equipment.status === EquipmentStatus.IN_USE) equipment.status = EquipmentStatus.AVAILABLE;
                        await manager.getRepository(Equipment).save(equipment);
                    }
                    reservation.status = ReservationStatus.RELEASED;
                }
                await manager.getRepository(BookingReservation).save(reservation);
            }
            await manager.getRepository(Booking).update({ bookingId }, { status: BookingStatus.COMPLETED, completedAt: new Date() });
            await this.auditService.logAction(manager, 'COMPLETE_BOOKING', actor.userId, String(bookingId),
                { chemicalsUsed: dto.chemicalsUsed ?? [] }, { updatedAt: new Date() });
        });
        return this.findOne(bookingId, actor);
    }

    private isStaff(actor: AuthUser) {
        return actor.accountType === 'ADMIN' || actor.role === UserRole.MANAGER || actor.role === UserRole.LAB_ASSISTANT;
    }

    private async transitionBooking(bookingId: number, from: BookingStatus, to: BookingStatus, actor: AuthUser, action: string) {
        await this.bookingsRepo.manager.transaction(async (manager) => {
            const booking = await manager.getRepository(Booking).findOne({ where: { bookingId }, lock: { mode: 'pessimistic_write' } });
            if (!booking) throw new NotFoundException(`Booking ${bookingId} not found`);
            if (booking.status !== from) throw new ConflictException(`Booking must be ${from} before it can move to ${to}.`);
            const now = new Date();
            await manager.getRepository(Booking).update({ bookingId }, { status: to, checkedInAt: now });
            await this.auditService.logAction(manager, action, actor.userId, String(bookingId), undefined, { updatedAt: now });
        });
        return this.findOne(bookingId, actor);
    }

    private async releaseSlot(manager: import('typeorm').EntityManager, booking: Booking) {
        if (booking.status !== BookingStatus.APPROVED || !booking.requestedSlotId) return;
        const slot = await manager.getRepository(Slot).findOne({
            where: { id: booking.requestedSlotId }, lock: { mode: 'pessimistic_write' },
        });
        if (!slot) return;
        slot.countCapacity = Math.max(0, slot.countCapacity - 1);
        if (slot.status === SlotStatus.BOOKED && slot.countCapacity < slot.maxCapacity) slot.status = SlotStatus.FREE;
        await manager.getRepository(Slot).save(slot);
    }

    private async reserveResources(manager: import('typeorm').EntityManager, booking: Booking) {
        const reservationRepo = manager.getRepository(BookingReservation);
        const chemicalRequests = [...(booking.chemicalRequests ?? [])]
            .sort((a, b) => a.chemicalId.localeCompare(b.chemicalId));
        for (const request of chemicalRequests) {
            let remaining = Number(request.quantity);
            const containers = await manager.getRepository(ChemicalContainer)
                .createQueryBuilder('container')
                .where('container.chemicalId = :chemicalId', { chemicalId: request.chemicalId })
                .andWhere('container.unit = :unit', { unit: request.unit })
                .andWhere('(container.expiresOn IS NULL OR container.expiresOn >= CURRENT_DATE)')
                .orderBy('container.expiresOn', 'ASC', 'NULLS LAST')
                .addOrderBy('container.createdAt', 'ASC')
                .setLock('pessimistic_write')
                .getMany();
            for (const container of containers) {
                const [result] = await manager.getRepository(BookingReservation)
                    .createQueryBuilder('reservation')
                    .select('COALESCE(SUM(reservation.quantity), 0)', 'reserved')
                    .where('reservation.containerId = :containerId', { containerId: container.id })
                    .andWhere('reservation.status = :status', { status: ReservationStatus.ACTIVE })
                    .getRawMany<{ reserved: string }>();
                const available = Math.max(0, Number(container.quantity) - Number(result?.reserved ?? 0));
                const allocation = Math.min(remaining, available);
                if (allocation <= 0) continue;
                await reservationRepo.save(reservationRepo.create({
                    bookingId: booking.bookingId, containerId: container.id, equipmentId: null,
                    quantity: allocation.toFixed(3), unit: request.unit, status: ReservationStatus.ACTIVE,
                }));
                remaining = Number((remaining - allocation).toFixed(3));
                if (remaining <= 0) break;
            }
            if (remaining > 0.0005) {
                throw new ConflictException(`Insufficient non-expired stock for chemical ${request.chemicalId}.`);
            }
        }

        const equipmentRequests = [...(booking.equipmentRequests ?? [])]
            .sort((a, b) => a.equipmentId - b.equipmentId);
        for (const request of equipmentRequests) {
            const equipment = await manager.getRepository(Equipment).findOne({
                where: { equipId: request.equipmentId }, lock: { mode: 'pessimistic_write' },
            });
            if (!equipment || equipment.status !== EquipmentStatus.AVAILABLE || equipment.availability < request.quantity) {
                throw new ConflictException(`Insufficient available equipment for item ${request.equipmentId}.`);
            }
            equipment.availability -= request.quantity;
            if (equipment.availability === 0) equipment.status = EquipmentStatus.IN_USE;
            await manager.getRepository(Equipment).save(equipment);
            await reservationRepo.save(reservationRepo.create({
                bookingId: booking.bookingId, containerId: null, equipmentId: equipment.equipId,
                quantity: String(request.quantity), unit: 'unit', status: ReservationStatus.ACTIVE,
            }));
        }
    }

    private async releaseResources(manager: import('typeorm').EntityManager, booking: Booking) {
        const reservationRepo = manager.getRepository(BookingReservation);
        const reservations = await reservationRepo.createQueryBuilder('reservation')
            .where('reservation.bookingId = :bookingId', { bookingId: booking.bookingId })
            .andWhere('reservation.status = :status', { status: ReservationStatus.ACTIVE })
            .orderBy('reservation.id', 'ASC')
            .setLock('pessimistic_write')
            .getMany();
        for (const reservation of reservations) {
            if (reservation.equipmentId !== null) {
                const equipment = await manager.getRepository(Equipment).findOne({
                    where: { equipId: reservation.equipmentId }, lock: { mode: 'pessimistic_write' },
                });
                if (equipment) {
                    equipment.availability += Number(reservation.quantity);
                    if (equipment.status === EquipmentStatus.IN_USE) equipment.status = EquipmentStatus.AVAILABLE;
                    await manager.getRepository(Equipment).save(equipment);
                }
            }
            reservation.status = ReservationStatus.RELEASED;
            await reservationRepo.save(reservation);
        }
    }

    private async findBooking(bookingId: number) {
        if (!Number.isInteger(bookingId) || bookingId <= 0) {
            throw new BadRequestException('Invalid booking ID');
        }

        const booking = await this.bookingQuery()
            .where('booking.bookingId = :bookingId', { bookingId })
            .getOne();
        if (!booking) throw new NotFoundException(`Booking ${bookingId} not found`);
        return booking;
    }

    private async findGroup(groupName: string) {
        const group = await this.groupsRepo
            .createQueryBuilder('group')
            .leftJoinAndSelect('group.memberships', 'membership')
            .leftJoinAndSelect('membership.user', 'member')
            .leftJoinAndSelect('group.createdBy', 'creator')
            .where('group.name = :groupName', { groupName })
            .getOne();
        if (!group) throw new NotFoundException(`Group ${groupName} not found`);
        return group;
    }

    private bookingQuery() {
        return this.bookingsRepo
            .createQueryBuilder('booking')
            .leftJoinAndSelect('booking.group', 'group')
            .leftJoinAndSelect('group.memberships', 'membership')
            .leftJoinAndSelect('membership.user', 'member')
            .leftJoinAndSelect('group.createdBy', 'creator')
            .leftJoinAndSelect('booking.manager', 'manager')
            .leftJoinAndSelect('booking.requestedSlot', 'requestedSlot')
            .distinct(true);
    }

    private canViewAll(actor: AuthUser): boolean {
        return actor.accountType === 'ADMIN' || actor.role === UserRole.MANAGER;
    }

    private ensureCanView(booking: Booking, actor: AuthUser) {
        if (!this.canViewAll(actor) && !this.isGroupMember(booking.group, actor.userId)) {
            throw new ForbiddenException('Only group members can view this booking');
        }
    }

    private ensureCanManage(booking: Booking, actor: AuthUser) {
        const isAdmin = actor.accountType === 'ADMIN';
        const isGroupMember =
            actor.accountType === 'USER' && this.isGroupMember(booking.group, actor.userId);
        const isApproved = Boolean(booking.manager ?? booking.userId);

        if (!isAdmin && (!isGroupMember || isApproved)) {
            throw new ForbiddenException('Only group members may manage a booking before approval');
        }
    }

    private ensureNotCancelled(booking: Booking) {
        if (booking.cancelAt) {
            throw new ConflictException('Cancelled bookings cannot be changed');
        }
    }

    private isGroupMember(group: Group, userId: string): boolean {
        const creatorUserId = group.createdBy?.userId ?? group.createdByUserId;
        return (
            creatorUserId === userId ||
            Boolean(group.memberships?.some((membership) => membership.user?.userId === userId))
        );
    }

    private toResponse(booking: Booking) {
        return {
            bookingId: booking.bookingId,
            title: booking.title,
            createdAt: booking.createdAt,
            updatedAt: booking.updatedAt,
            cancelAt: booking.cancelAt ?? null,
            groupName: booking.group?.name ?? booking.groupName,
            userId: booking.manager?.userId ?? booking.userId ?? null,
            status: booking.status,
            purpose: booking.purpose,
            procedure: booking.procedure,
            temperatureC: booking.temperatureC,
            pressureKpa: booking.pressureKpa,
            emergencyContact: booking.emergencyContact,
            teamMemberIds: booking.teamMemberIds,
            slotId: booking.requestedSlot?.id ?? booking.requestedSlotId,
            agreementVersion: booking.agreementVersion,
            agreementAcceptedAt: booking.agreementAcceptedAt,
            rejectionReason: booking.rejectionReason,
            chemicals: booking.chemicalRequests,
            equipment: booking.equipmentRequests,
        };
    }
}
