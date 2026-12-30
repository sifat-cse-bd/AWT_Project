import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, ILike, IsNull, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { CreateEquipmentDto } from './dto/create-equipment.dto.js';
import { UpdateEquipmentDto } from './dto/update-equipment.dto.js';
import { Equipment, EquipmentStatus } from './entities/equipment.entity.js';
import { EquipmentTrackingMode } from './entities/equipment.entity.js';
import { EquipmentUnit } from './entities/equipment-unit.entity.js';
import { EquipmentMaintenanceRecord } from './entities/maintenance-record.entity.js';
import { CreateEquipmentUnitDto } from './dto/create-equipment-unit.dto.js';
import { RecordMaintenanceDto } from './dto/record-maintenance.dto.js';
import { randomBytes } from 'node:crypto';
import { StorageEntity } from '../storage/entities/storage.entity.js';
import { Booking, } from '../bookings/entities/booking.entity.js';
import { BookingStatus } from '../bookings/entities/booking-status.enum.js';
import { BookingReservation, ReservationStatus } from '../bookings/entities/booking-reservation.entity.js';
import { EquipmentUnitUsage } from './entities/equipment-unit-usage.entity.js';
import { CheckoutEquipmentUnitDto } from './dto/checkout-equipment-unit.dto.js';
import { ReturnEquipmentUnitDto } from './dto/return-equipment-unit.dto.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';

@Injectable()
export class EquipmentsService {
  constructor(
    @InjectRepository(Equipment) private readonly equipmentRepo: Repository<Equipment>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateEquipmentDto, actor: AuthUser) {
    if (dto.availability > dto.totalQty) throw new BadRequestException('Available quantity cannot exceed total quantity.');
    const observer = await this.usersRepo.findOne({ where: { userId: dto.userId, isActive: true } });
    if (!observer || observer.role !== RegisterableUserRole.LAB_ASSISTANT) {
      throw new BadRequestException('An active lab assistant must be assigned as observer.');
    }
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Equipment);
      const saved = await repo.save(repo.create({
        name: dto.name, description: dto.description, totalQty: dto.totalQty,
        availability: dto.trackingMode === EquipmentTrackingMode.SERIALIZED ? 0 : dto.availability,
        labAssistantId: dto.userId, status: EquipmentStatus.AVAILABLE,
        trackingMode: dto.trackingMode ?? EquipmentTrackingMode.QUANTITY,
      }));
      await this.audit.logAction(manager, 'CREATE_EQUIPMENT', actor.userId, String(saved.equipId),
        { name: saved.name, totalQty: saved.totalQty }, undefined);
      return saved;
    });
  }

  async findAll() {
    return this.equipmentRepo.find({ relations: { labAssistant: true }, order: { createdAt: 'DESC' } });
  }

  async findOne(id: number) {
    const equipment = await this.equipmentRepo.findOne({ where: { equipId: id }, relations: { labAssistant: true } });
    if (!equipment) throw new NotFoundException(`Equipment ${id} was not found.`);
    return equipment;
  }

  async search(name: string) {
    if (!name.trim()) throw new BadRequestException('Equipment name is required for search.');
    return this.equipmentRepo.find({ where: { name: ILike(`%${name.trim()}%`) }, order: { name: 'ASC' } });
  }

  async update(id: number, dto: UpdateEquipmentDto, actor: AuthUser) {
    const equipment = await this.findOne(id);
    const totalQty = dto.totalQty ?? equipment.totalQty;
    const availability = dto.availability ?? equipment.availability;
    if (availability > totalQty) throw new BadRequestException('Available quantity cannot exceed total quantity.');
    const currentTrackingMode = equipment.trackingMode;
    const nextTrackingMode = dto.trackingMode ?? currentTrackingMode;
    const unitCount = await this.dataSource.getRepository(EquipmentUnit).count({ where: { equipmentId: id } });
    if (unitCount > 0 && nextTrackingMode !== currentTrackingMode) {
      throw new ConflictException('Tracking mode cannot change after serialized units have been registered.');
    }
    if (nextTrackingMode === EquipmentTrackingMode.SERIALIZED && dto.availability !== undefined) {
      throw new BadRequestException('Serialized availability is derived from unit status.');
    }
    if (totalQty < unitCount) throw new BadRequestException('Total quantity cannot be lower than registered serialized units.');
    if (dto.userId !== undefined) {
      const observer = await this.usersRepo.findOne({ where: { userId: dto.userId, isActive: true } });
      if (!observer || observer.role !== RegisterableUserRole.LAB_ASSISTANT) {
        throw new BadRequestException('An active lab assistant must be assigned as observer.');
      }
      equipment.labAssistantId = dto.userId;
    }
    Object.assign(equipment, dto);
    if (nextTrackingMode === EquipmentTrackingMode.SERIALIZED && currentTrackingMode !== EquipmentTrackingMode.SERIALIZED) {
      equipment.availability = 0;
    }
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(Equipment).save(equipment);
      await this.audit.logAction(manager, 'UPDATE_EQUIPMENT', actor.userId, String(id),
        { fields: Object.keys(dto) }, { updatedAt: new Date() });
      return saved;
    });
  }

  async checkAvailability(id: number, requestedQty: number) {
    if (!Number.isInteger(requestedQty) || requestedQty < 1) throw new BadRequestException('Requested quantity must be a positive integer.');
    const equipment = await this.findOne(id);
    return { equipId: id, requestedQty, availableQty: equipment.availability, available: equipment.availability >= requestedQty };
  }

  async remove(id: number, actor: AuthUser) {
    const equipment = await this.findOne(id);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Equipment).softRemove(equipment);
      await this.audit.logAction(manager, 'DELETE_EQUIPMENT', actor.userId, String(id), undefined, { deletedAt: new Date() });
    });
    return { message: 'Equipment soft-deleted.', id };
  }

  async listUnits(equipmentId: number) {
    await this.findOne(equipmentId);
    return this.dataSource.getRepository(EquipmentUnit).find({
      where: { equipmentId }, relations: { storage: true }, order: { serialNumber: 'ASC' },
    });
  }

  async createUnit(equipmentId: number, dto: CreateEquipmentUnitDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const equipmentRepo = manager.getRepository(Equipment);
      const equipment = await equipmentRepo.findOne({
        where: { equipId: equipmentId }, lock: { mode: 'pessimistic_write' },
      });
      if (!equipment) throw new NotFoundException(`Equipment ${equipmentId} was not found.`);
      if (equipment.trackingMode !== EquipmentTrackingMode.SERIALIZED) {
        throw new BadRequestException('Units are available only for serialized equipment.');
      }
      const unitRepo = manager.getRepository(EquipmentUnit);
      const unitCount = await unitRepo.count({ where: { equipmentId } });
      if (unitCount >= equipment.totalQty) throw new ConflictException('The registered unit count already matches total quantity.');
      if (dto.storageId && !(await manager.getRepository(StorageEntity).exists({ where: { id: dto.storageId } }))) {
        throw new NotFoundException(`Storage ${dto.storageId} was not found.`);
      }
      const unit = await unitRepo.save(unitRepo.create({
        equipmentId, serialNumber: dto.serialNumber.trim(), qrCode: randomBytes(24).toString('base64url'),
        status: EquipmentStatus.AVAILABLE, condition: dto.condition ?? null, storageId: dto.storageId ?? null,
      }));
      equipment.availability += 1;
      await equipmentRepo.save(equipment);
      await this.audit.logAction(manager, 'CREATE_EQUIPMENT_UNIT', actor.userId, unit.id,
        { equipmentId, serialNumber: unit.serialNumber }, undefined);
      return Object.assign(unit, { qrUrl: `${(process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? '5000'}`).replace(/\/$/, '')}/equipments/qr/${unit.qrCode}` });
    });
  }

  async getUnitByQr(qrCode: string) {
    const unit = await this.dataSource.getRepository(EquipmentUnit).findOne({
      where: { qrCode }, relations: { equipment: true, storage: true },
    });
    if (!unit) throw new NotFoundException('Equipment QR code was not found.');
    return unit;
  }

  async recordMaintenance(unitId: string, dto: RecordMaintenanceDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const unitRepo = manager.getRepository(EquipmentUnit);
      const unit = await unitRepo.findOne({ where: { id: unitId }, lock: { mode: 'pessimistic_write' } });
      if (!unit) throw new NotFoundException(`Equipment unit ${unitId} was not found.`);
      if (unit.status !== EquipmentStatus.AVAILABLE) throw new BadRequestException('Only available units can enter maintenance.');
      const equipmentRepo = manager.getRepository(Equipment);
      const equipment = await equipmentRepo.findOne({ where: { equipId: unit.equipmentId }, lock: { mode: 'pessimistic_write' } });
      if (!equipment || equipment.availability < 1) throw new ConflictException('This unit is reserved or otherwise unavailable.');
      unit.status = EquipmentStatus.MAINTENANCE;
      await unitRepo.save(unit);
      equipment.availability -= 1;
      if (equipment.availability === 0) equipment.status = EquipmentStatus.MAINTENANCE;
      await equipmentRepo.save(equipment);
      const recordRepo = manager.getRepository(EquipmentMaintenanceRecord);
      const record = await recordRepo.save(recordRepo.create({
        equipmentUnitId: unit.id, maintenanceDate: dto.maintenanceDate,
        cost: dto.cost.toFixed(2), description: dto.description, performedBy: actor.userId, completedAt: null,
      }));
      await this.audit.logAction(manager, 'RECORD_EQUIPMENT_MAINTENANCE', actor.userId, record.id,
        { equipmentUnitId: unit.id, cost: dto.cost }, undefined);
      return record;
    });
  }

  async completeMaintenance(unitId: string, damaged: boolean, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const unitRepo = manager.getRepository(EquipmentUnit);
      const unit = await unitRepo.findOne({ where: { id: unitId }, lock: { mode: 'pessimistic_write' } });
      if (!unit || unit.status !== EquipmentStatus.MAINTENANCE) throw new NotFoundException('Unit is not currently in maintenance.');
      unit.status = damaged ? EquipmentStatus.DAMAGED : EquipmentStatus.AVAILABLE;
      await unitRepo.save(unit);
      const record = await manager.getRepository(EquipmentMaintenanceRecord).findOne({
        where: { equipmentUnitId: unitId, completedAt: IsNull() }, order: { createdAt: 'DESC' },
      });
      if (record) { record.completedAt = new Date(); await manager.getRepository(EquipmentMaintenanceRecord).save(record); }
      if (!damaged) {
        const equipment = await manager.getRepository(Equipment).findOne({ where: { equipId: unit.equipmentId }, lock: { mode: 'pessimistic_write' } });
        if (equipment) {
          equipment.availability += 1;
          if (equipment.status === EquipmentStatus.MAINTENANCE) equipment.status = EquipmentStatus.AVAILABLE;
          await manager.getRepository(Equipment).save(equipment);
        }
      }
      await this.audit.logAction(manager, 'COMPLETE_EQUIPMENT_MAINTENANCE', actor.userId, unitId,
        { finalStatus: unit.status }, { updatedAt: new Date() });
      return unit;
    });
  }

  async checkoutUnit(bookingId: number, unitId: string, dto: CheckoutEquipmentUnitDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const booking = await manager.getRepository(Booking).findOne({ where: { bookingId }, lock: { mode: 'pessimistic_write' } });
      if (!booking || booking.status !== BookingStatus.CHECKED_IN) throw new BadRequestException('Equipment can be checked out only for a checked-in booking.');
      const unitRepo = manager.getRepository(EquipmentUnit);
      const unit = await unitRepo.findOne({ where: { id: unitId }, lock: { mode: 'pessimistic_write' } });
      if (!unit) throw new NotFoundException(`Equipment unit ${unitId} was not found.`);
      if (unit.status !== EquipmentStatus.AVAILABLE) throw new ConflictException('Equipment unit is not available.');
      const reservation = await manager.getRepository(BookingReservation).findOne({
        where: { bookingId, equipmentId: unit.equipmentId, status: ReservationStatus.ACTIVE },
      });
      if (!reservation) throw new ConflictException('This booking has no active reservation for this equipment.');
      const usageRepo = manager.getRepository(EquipmentUnitUsage);
      const usageCount = await usageRepo.count({ where: { bookingId, equipmentUnit: { equipmentId: unit.equipmentId } } });
      if (usageCount >= Number(reservation.quantity)) throw new ConflictException('The booking has already checked out its reserved equipment quantity.');
      unit.status = EquipmentStatus.IN_USE;
      unit.condition = dto.condition;
      await unitRepo.save(unit);
      const usage = await usageRepo.save(usageRepo.create({
        bookingId, equipmentUnitId: unitId, checkoutCondition: dto.condition,
        returnCondition: null, damaged: false, checkedOutBy: actor.userId, returnedBy: null, returnedAt: null,
      }));
      await this.audit.logAction(manager, 'CHECKOUT_EQUIPMENT_UNIT', actor.userId, usage.id,
        { bookingId, unitId, condition: dto.condition }, undefined);
      return usage;
    });
  }

  async returnUnit(usageId: string, dto: ReturnEquipmentUnitDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const usageRepo = manager.getRepository(EquipmentUnitUsage);
      const usage = await usageRepo.findOne({ where: { id: usageId }, lock: { mode: 'pessimistic_write' } });
      if (!usage) throw new NotFoundException(`Equipment use ${usageId} was not found.`);
      if (usage.returnedAt) throw new ConflictException('This equipment unit has already been returned.');
      const unitRepo = manager.getRepository(EquipmentUnit);
      const unit = await unitRepo.findOne({ where: { id: usage.equipmentUnitId }, lock: { mode: 'pessimistic_write' } });
      if (!unit || unit.status !== EquipmentStatus.IN_USE) throw new ConflictException('Equipment unit is not checked out.');
      unit.condition = dto.condition;
      unit.status = dto.damaged ? EquipmentStatus.DAMAGED : EquipmentStatus.AVAILABLE;
      await unitRepo.save(unit);
      usage.returnCondition = dto.condition;
      usage.damaged = dto.damaged;
      usage.returnedBy = actor.userId;
      usage.returnedAt = new Date();
      await usageRepo.save(usage);
      if (!dto.damaged) {
        const equipmentRepo = manager.getRepository(Equipment);
        const equipment = await equipmentRepo.findOne({ where: { equipId: unit.equipmentId }, lock: { mode: 'pessimistic_write' } });
        if (equipment) {
          equipment.availability += 1;
          if (equipment.status === EquipmentStatus.IN_USE || equipment.status === EquipmentStatus.MAINTENANCE) equipment.status = EquipmentStatus.AVAILABLE;
          await equipmentRepo.save(equipment);
        }
      }
      await this.audit.logAction(manager, 'RETURN_EQUIPMENT_UNIT', actor.userId, usage.id,
        { unitId: unit.id, damaged: dto.damaged }, { updatedAt: new Date() });
      return usage;
    });
  }
}
