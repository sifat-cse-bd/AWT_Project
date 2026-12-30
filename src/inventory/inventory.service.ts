import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.js';
import { AuditService } from '../audit/audit.service.js';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { ShelvesEntity } from '../storage/entities/shelves.entity.js';
import { StorageEntity } from '../storage/entities/storage.entity.js';
import { CompatibilityEngineService } from '../safety/compatibility-engine.service.js';
import { CompatibilitySeverity } from '../safety/enums/compatibility.enum.js';
import { AdjustContainerStockDto, ChangeContainerStockDto } from './dto/change-container-stock.dto.js';
import { ReceiveContainerDto } from './dto/receive-container.dto.js';
import { ChemicalContainer } from './entities/container.entity.js';
import { StockTransaction } from './entities/stock-transaction.entity.js';
import { StockTransactionType } from './enums/stock-transaction-type.enum.js';
import { BookingReservation, ReservationStatus } from '../bookings/entities/booking-reservation.entity.js';

@Injectable()
export class InventoryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly compatibility: CompatibilityEngineService,
    private readonly audit: AuditService,
    @InjectRepository(ChemicalContainer) private readonly containers: Repository<ChemicalContainer>,
    @InjectRepository(StockTransaction) private readonly transactions: Repository<StockTransaction>,
  ) {}

  async receive(dto: ReceiveContainerDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const chemical = await manager.getRepository(ChemicalEntity).findOne({ where: { id: dto.chemicalId } });
      if (!chemical) throw new NotFoundException(`Chemical ${dto.chemicalId} was not found.`);
      const location = await manager.getRepository(StorageEntity).findOne({
        where: { id: dto.locationId }, lock: { mode: 'pessimistic_write' },
      });
      if (!location) throw new NotFoundException(`Storage location ${dto.locationId} was not found.`);
      await this.validateShelf(dto.shelfId, location.id, manager.getRepository(ShelvesEntity));
      const safetyCheck = await this.compatibility.checkStorageCompatibility(chemical.id, location.id);
      if (safetyCheck.highestSeverity === CompatibilitySeverity.CRITICAL_BLOCK) {
        throw new ConflictException({ message: 'Container placement blocked by safety compatibility.', safetyCheck });
      }
      const container = await manager.getRepository(ChemicalContainer).save(manager.getRepository(ChemicalContainer).create({
        chemicalId: chemical.id, quantity: dto.quantity.toFixed(3), unit: dto.unit,
        batchNumber: dto.batchNumber ?? null, expiresOn: dto.expiresOn ?? null,
        locationId: location.id, shelfId: dto.shelfId ?? null,
        qrCode: randomBytes(24).toString('base64url'),
      }));
      await this.record(manager, container, StockTransactionType.RECEIVE, dto.quantity, 0, dto.quantity,
        null, location.id, actor, dto.reason);
      await this.audit.logAction(manager, 'RECEIVE_CHEMICAL_CONTAINER', actor.userId, container.id,
        { chemicalId: chemical.id, quantity: dto.quantity, unit: dto.unit }, undefined);
      return Object.assign(container, { qrUrl: this.qrUrl(container.qrCode), safetyCheck });
    });
  }

  async list(chemicalId?: string) {
    return this.containers.find({
      where: chemicalId ? { chemicalId } : {},
      relations: { chemical: true, location: true, shelf: true },
      order: { chemicalId: 'ASC', createdAt: 'ASC' },
    });
  }

  async availability() {
    const rows = await this.dataSource.query(`
      SELECT container.chemical_id AS "chemicalId", container.unit,
        SUM(GREATEST(container.quantity - COALESCE(active.reserved, 0), 0))::numeric(14,3) AS "availableQuantity"
      FROM chemical_containers container
      LEFT JOIN (
        SELECT container_id, SUM(quantity) AS reserved
        FROM booking_reservations WHERE status = 'ACTIVE' GROUP BY container_id
      ) active ON active.container_id = container.id
      WHERE container.quantity > 0 AND (container.expires_on IS NULL OR container.expires_on >= CURRENT_DATE)
      GROUP BY container.chemical_id, container.unit
      ORDER BY container.chemical_id, container.unit
    `) as Array<{ chemicalId: string; unit: string; availableQuantity: string }>;
    return rows.map((row) => ({ ...row, availableQuantity: Number(row.availableQuantity) }));
  }

  async getByQr(qrCode: string) {
    const container = await this.containers.findOne({
      where: { qrCode }, relations: { chemical: { hazardTags: { hazardTag: true } }, location: true, shelf: true },
    });
    if (!container) throw new NotFoundException('Container QR code was not found.');
    return container;
  }

  async history(containerId: string) {
    const exists = await this.containers.exists({ where: { id: containerId } });
    if (!exists) throw new NotFoundException(`Container ${containerId} was not found.`);
    return this.transactions.find({ where: { containerId }, order: { createdAt: 'DESC', id: 'DESC' } });
  }

  move(containerId: string, dto: ChangeContainerStockDto, actor: AuthUser) {
    if (!dto.locationId) throw new BadRequestException('locationId is required to move a container.');
    return this.dataSource.transaction(async (manager) => {
      const container = await this.lockContainer(manager, containerId);
      const location = await manager.getRepository(StorageEntity).findOne({
        where: { id: dto.locationId }, lock: { mode: 'pessimistic_write' },
      });
      if (!location) throw new NotFoundException(`Storage location ${dto.locationId} was not found.`);
      await this.validateShelf(dto.shelfId, location.id, manager.getRepository(ShelvesEntity));
      const safetyCheck = await this.compatibility.checkStorageCompatibility(container.chemicalId, location.id);
      if (safetyCheck.highestSeverity === CompatibilitySeverity.CRITICAL_BLOCK) {
        throw new ConflictException({ message: 'Container move blocked by safety compatibility.', safetyCheck });
      }
      const previousLocationId = container.locationId;
      container.locationId = location.id;
      container.shelfId = dto.shelfId ?? null;
      await manager.getRepository(ChemicalContainer).save(container);
      await this.record(manager, container, StockTransactionType.MOVE, Number(container.quantity), Number(container.quantity), Number(container.quantity), previousLocationId, location.id, actor, dto.reason);
      await this.audit.logAction(manager, 'MOVE_CHEMICAL_CONTAINER', actor.userId, container.id,
        { fromLocationId: previousLocationId, toLocationId: location.id }, undefined);
      return Object.assign(container, { qrUrl: this.qrUrl(container.qrCode), safetyCheck });
    });
  }

  issue(containerId: string, dto: ChangeContainerStockDto, actor: AuthUser) {
    return this.changeQuantity(containerId, dto, actor, StockTransactionType.ISSUE, -1);
  }

  returnStock(containerId: string, dto: ChangeContainerStockDto, actor: AuthUser) {
    return this.changeQuantity(containerId, dto, actor, StockTransactionType.RETURN, 1);
  }

  waste(containerId: string, dto: ChangeContainerStockDto, actor: AuthUser) {
    return this.changeQuantity(containerId, dto, actor, StockTransactionType.WASTE, -1);
  }

  async adjust(containerId: string, dto: AdjustContainerStockDto, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const container = await this.lockContainer(manager, containerId);
      const before = Number(container.quantity);
      const delta = dto.quantityAfter - before;
      if (Math.abs(delta) < 0.0005) throw new BadRequestException('The adjusted quantity must differ from current stock.');
      const [reservedResult] = await manager.getRepository(BookingReservation).createQueryBuilder('reservation')
        .select('COALESCE(SUM(reservation.quantity), 0)', 'reserved')
        .where('reservation.containerId = :containerId', { containerId })
        .andWhere('reservation.status = :status', { status: ReservationStatus.ACTIVE })
        .getRawMany<{ reserved: string }>();
      if (dto.quantityAfter + 0.0005 < Number(reservedResult?.reserved ?? 0)) {
        throw new ConflictException('Adjusted stock cannot be lower than active reservations.');
      }
      container.quantity = dto.quantityAfter.toFixed(3);
      await manager.getRepository(ChemicalContainer).save(container);
      await this.record(manager, container, StockTransactionType.ADJUST, Math.abs(delta), before,
        dto.quantityAfter, delta < 0 ? container.locationId : null, delta > 0 ? container.locationId : null,
        actor, dto.reason);
      await this.audit.logAction(manager, 'ADJUST_CHEMICAL_STOCK', actor.userId, container.id,
        { quantityBefore: before, quantityAfter: dto.quantityAfter, reason: dto.reason }, undefined);
      return container;
    });
  }

  private async changeQuantity(containerId: string, dto: ChangeContainerStockDto, actor: AuthUser,
    type: StockTransactionType, multiplier: 1 | -1) {
    return this.dataSource.transaction(async (manager) => {
      const container = await this.lockContainer(manager, containerId);
      const before = Number(container.quantity);
      const after = before + dto.quantity * multiplier;
      if (after < -0.0005) throw new ConflictException('Container stock cannot become negative.');
      if (multiplier < 0) {
        const [reservedResult] = await manager.getRepository(BookingReservation).createQueryBuilder('reservation')
          .select('COALESCE(SUM(reservation.quantity), 0)', 'reserved')
          .where('reservation.containerId = :containerId', { containerId })
          .andWhere('reservation.status = :status', { status: ReservationStatus.ACTIVE })
          .getRawMany<{ reserved: string }>();
        if (after + 0.0005 < Number(reservedResult?.reserved ?? 0)) {
          throw new ConflictException('Stock is reserved for an active booking.');
        }
      }
      container.quantity = Math.max(0, after).toFixed(3);
      await manager.getRepository(ChemicalContainer).save(container);
      await this.record(manager, container, type, dto.quantity, before, Number(container.quantity),
        type === StockTransactionType.ISSUE || type === StockTransactionType.WASTE ? container.locationId : null,
        type === StockTransactionType.RETURN ? container.locationId : null, actor, dto.reason);
      await this.audit.logAction(manager, `${type}_CHEMICAL_STOCK`, actor.userId, container.id,
        { quantity: dto.quantity, quantityBefore: before, quantityAfter: container.quantity, reason: dto.reason }, undefined);
      return container;
    });
  }

  private async lockContainer(manager: import('typeorm').EntityManager, id: string) {
    const container = await manager.getRepository(ChemicalContainer).findOne({
      where: { id }, lock: { mode: 'pessimistic_write' },
    });
    if (!container) throw new NotFoundException(`Container ${id} was not found.`);
    return container;
  }

  private async validateShelf(shelfId: string | undefined, locationId: string, repo: Repository<ShelvesEntity>) {
    if (!shelfId) return;
    const shelf = await repo.findOne({ where: { id: shelfId, storage: { id: locationId } } });
    if (!shelf) throw new ConflictException('The selected shelf does not belong to the target storage location.');
  }

  private record(manager: import('typeorm').EntityManager, container: ChemicalContainer,
    type: StockTransactionType, quantity: number, before: number, after: number,
    fromLocationId: string | null, toLocationId: string | null, actor: AuthUser, reason: string) {
    return manager.getRepository(StockTransaction).save(manager.getRepository(StockTransaction).create({
      containerId: container.id, type, quantity: quantity.toFixed(3),
      quantityBefore: before.toFixed(3), quantityAfter: after.toFixed(3),
      fromLocationId, toLocationId, performedBy: actor.userId, reason, metadata: {},
    }));
  }

  private qrUrl(qrCode: string) {
    const base = (process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? '5000'}`).replace(/\/$/, '');
    return `${base}/inventory/qr/${encodeURIComponent(qrCode)}`;
  }
}
