import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { ShelvesEntity } from '../storages/entities/shelves.entity.js';
import { StorageEntity } from '../storages/entities/storage.entity.js';
import { CompatibilityEngineService } from './compatibility-engine.service.js';
import { StorageItemEntity } from './entities/storage-item.entity.js';
import { CompatibilitySeverity } from './enums/compatibility.enum.js';
import { CreateStorageItemDto } from './dto/create-storage-item.dto.js';
import { MoveStorageItemDto } from './dto/move-storage-item.dto.js';

@Injectable()
export class InventoryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly compatibilityEngine: CompatibilityEngineService,
    @InjectRepository(StorageItemEntity)
    private readonly storageItemRepository: Repository<StorageItemEntity>,
  ) {}

  async add(dto: CreateStorageItemDto) {
    return this.dataSource.transaction(async (manager) => {
      const location = await manager.getRepository(StorageEntity).findOne({
        where: { id: dto.locationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!location)
        throw new NotFoundException(
          `Storage location ${dto.locationId} was not found.`,
        );

      const chemical = await manager.getRepository(ChemicalEntity).findOne({
        where: { id: dto.chemicalId },
      });
      if (!chemical)
        throw new NotFoundException(
          `Chemical ${dto.chemicalId} was not found in the local registry.`,
        );

      await this.validateShelf(
        dto.shelfId,
        location.id,
        manager.getRepository(ShelvesEntity),
      );
      const safetyCheck =
        await this.compatibilityEngine.checkStorageCompatibility(
          chemical.id,
          location.id,
        );
      this.throwIfBlocked(safetyCheck);

      const item = manager.getRepository(StorageItemEntity).create({
        chemicalId: chemical.id,
        locationId: location.id,
        shelfId: dto.shelfId ?? null,
        quantity: dto.quantity ?? null,
        quantityUnit: dto.quantityUnit ?? null,
      });
      return {
        item: await manager.getRepository(StorageItemEntity).save(item),
        safetyCheck,
      };
    });
  }

  async move(itemId: string, dto: MoveStorageItemDto) {
    return this.dataSource.transaction(async (manager) => {
      const item = await manager.getRepository(StorageItemEntity).findOne({
        where: { id: itemId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item)
        throw new NotFoundException(`Storage item ${itemId} was not found.`);

      const location = await manager.getRepository(StorageEntity).findOne({
        where: { id: dto.locationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!location)
        throw new NotFoundException(
          `Storage location ${dto.locationId} was not found.`,
        );

      await this.validateShelf(
        dto.shelfId,
        location.id,
        manager.getRepository(ShelvesEntity),
      );
      const safetyCheck =
        await this.compatibilityEngine.checkStorageCompatibility(
          item.chemicalId,
          location.id,
        );
      this.throwIfBlocked(safetyCheck);

      item.locationId = location.id;
      item.shelfId = dto.shelfId ?? null;
      return {
        item: await manager.getRepository(StorageItemEntity).save(item),
        safetyCheck,
      };
    });
  }

  async list() {
    return this.storageItemRepository.find({
      relations: { chemical: true, storage: true, shelf: true },
      order: { id: 'ASC' },
    });
  }

  private async validateShelf(
    shelfId: string | null | undefined,
    locationId: string,
    shelfRepository: Repository<ShelvesEntity>,
  ): Promise<void> {
    if (!shelfId) return;
    const shelf = await shelfRepository.findOne({
      where: { id: shelfId, storage: { id: locationId } },
    });
    if (!shelf) {
      throw new ConflictException(
        'The selected shelf does not belong to the target storage location.',
      );
    }
  }

  private throwIfBlocked(
    result: Awaited<
      ReturnType<CompatibilityEngineService['checkStorageCompatibility']>
    >,
  ): void {
    if (result.highestSeverity === CompatibilitySeverity.CRITICAL_BLOCK) {
      throw new ConflictException({
        message: 'Storage action blocked by a critical compatibility conflict.',
        safetyCheck: result,
      });
    }
  }
}
