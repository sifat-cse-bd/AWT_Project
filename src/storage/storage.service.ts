import { Injectable, ConflictException, InternalServerErrorException, BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { StorageEntity } from './entities/storage.entity.js';
import { CreateStorageDto } from './dtos/create-storage.dto.js';
import { ShelvesEntity } from './entities/shelves.entity.js';
import { StorageType } from './enum/storage.enum.js';
import { CreateShelveDto } from './dtos/create-shelves.dto.js';
import { randomBytes } from 'node:crypto';
import { ChemicalContainer } from '../inventory/entities/container.entity.js';
import { StorageItemEntity } from '../safety/entities/storage-item.entity.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';




export const StoragePrefix: Record<StorageType, string> = {
    [StorageType.CABINET]: 'CAB',
    [StorageType.OPEN_RACK]: 'RCK',
    [StorageType.FRIDGE]: 'FRG',
    [StorageType.EXPLOSION_FRIDGE]: 'EFR',
    [StorageType.FREEZER]: 'FZR',
    [StorageType.DESICCATOR]: 'DSC',
    [StorageType.FUME_HOOD]: 'FMH',
    [StorageType.GAS_RACK]: 'GAS',
};

@Injectable()
export class StorageService {
    constructor(
        private readonly dataSource: DataSource,
        @InjectRepository(StorageEntity)
        private readonly storageRepo: Repository<StorageEntity>,
        private readonly audit: AuditService,
    ) { }


    async generateStorageCode(dto: CreateStorageDto, storageRepo: Repository<StorageEntity>) {
        const storageType = dto.type
        const prefix = StoragePrefix[storageType];

        const existingStorageCode = await storageRepo.findOne({
            select: { code: true },
            where: { type: storageType },
            order: { code: 'desc' }
        });
        if (existingStorageCode) {
            const lastNumber = Number(existingStorageCode.code.split('-')[1]);
            const nextNumber = lastNumber + 1;

            return `${prefix}-${String(nextNumber).padStart(4, '0')}`;
        } else {
            return `${prefix}-${String(1).padStart(4, '0')}`;
        }
    }

    async createStorage(storageDto: CreateStorageDto, actor: AuthUser) {
        try {
            return await this.dataSource.transaction(async (manager) => {

                // Transactional repositories
                const storageRepo = manager.getRepository(StorageEntity);
                const shelveRepo = manager.getRepository(ShelvesEntity);


                // 1. Generate Storage Code
                const code = await this.generateStorageCode(
                    storageDto,
                    storageRepo,
                );


                // 2. Create Storage
                if (storageDto.parentId) {
                    const parent = await storageRepo.findOne({ where: { id: storageDto.parentId } });
                    if (!parent) throw new NotFoundException(`Parent location ${storageDto.parentId} was not found.`);
                }
                const savedStorage = await storageRepo.save({
                    name: storageDto.name,
                    shelfNumber: storageDto.shelfNumber,
                    type: storageDto.type,
                    lightCondition: storageDto.lightCondition,
                    cabinetType: storageDto.cabinetType ?? null,
                    minTemp: storageDto.minTemp ?? null,
                    maxTemp: storageDto.maxTemp ?? null,
                    description: storageDto.description ?? null,
                    parentId: storageDto.parentId ?? null,
                    code,
                    buildingName: storageDto.buildingName ?? 'MAIN',
                    roomName: storageDto.roomName ?? 'LAB',
                    qrCode: randomBytes(24).toString('base64url'),
                    // minTemp: storageDto.minTemp ?? null,
                    // maxTemp: storageDto.maxTemp ?? null,
                });


                // 3. Generate Shelves
                const shelves = Array.from(
                    { length: storageDto.shelfNumber },
                    (_, index) => ({
                        shelfCode: `${code}-SH-${String(index + 1).padStart(3, '0')}`,

                        shelfNumber: index + 1,

                        currentProductCount: 0,

                        hasSpace: true,

                        hasSpillTray: false,

                        description: storageDto.description ?? null,

                        storage: savedStorage,
                    }),
                );

                // 4. Save All Shelves
                const savedShelves = await shelveRepo.save(shelves);

                await this.audit.logAction(manager, 'CREATE_STORAGE_LOCATION', actor.userId,
                    savedStorage.id, { code, type: savedStorage.type, buildingName: savedStorage.buildingName,
                        roomName: savedStorage.roomName }, undefined);


                return {
                    message: 'Storage created successfully!',
                    data: {
                        storage: savedStorage,
                        shelves: savedShelves,
                        qrUrl: `${(process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? '5000'}`).replace(/\/$/, '')}/storage/qr/${savedStorage.qrCode}`,
                    },
                };
            });

        } catch (err) {
            if (
                err instanceof ConflictException ||
                err instanceof BadRequestException
            ) {
                throw err;
            }

            console.error(err);

            throw new InternalServerErrorException(
                'Failed to create storage',
            );
        }
    }

    async getByQr(qrCode: string) {
        const storage = await this.storageRepo.findOne({ where: { qrCode }, relations: { shelves: true } });
        if (!storage) throw new NotFoundException('Storage location QR code was not found.');
        const [containers, legacyItems] = await Promise.all([
            this.dataSource.getRepository(ChemicalContainer).find({
                where: { locationId: storage.id },
                relations: { chemical: { hazardTags: { hazardTag: true } }, shelf: true },
                order: { chemicalId: 'ASC', expiresOn: 'ASC' },
            }),
            this.dataSource.getRepository(StorageItemEntity).find({
                where: { locationId: storage.id },
                relations: { chemical: { hazardTags: { hazardTag: true } }, shelf: true },
            }),
        ]);
        return { storage, containers, legacyItems };
    }

    async getAllStorageByType(storageType: StorageType) {
        try {
            if (!Object.values(StorageType).includes(storageType)) {
                throw new BadRequestException('Invalid storage type!');
            }

            const storage = await this.storageRepo.find({
                select: {
                    code: true,
                    name: true,
                    shelfNumber: true,
                    type: true,
                    lightCondition: true,
                    minTemp: true,
                    maxTemp: true,
                    description: true,
                },
                where: {
                    type: storageType,
                },
                order: {
                    code: 'DESC'
                }
            });

            if (storage.length === 0) {
                throw new NotFoundException(
                    `No ${storageType} found!`,
                );
            }

            return {
                message: `All  ${storageType} fetched successfully!`,
                total: storage.length,
                data: storage,
            };

        } catch (err) {
            if (err instanceof HttpException) {
                throw err;
            }

            console.error(`Get All ${storageType} Error:`, err);

            throw new InternalServerErrorException(
                `Failed to fetch ${storageType}`,
            );
        }
    }

    async getAllCabinet(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getOpenRack(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllFridge(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllExplosionFridge(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllFreezer(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllDesiccator(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllFumeHood(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }

    async getAllGasRack(storageType: StorageType) {
        return await this.getAllStorageByType(storageType);
    }



    // async createStorage(storageDto: CreateStorageDto, shelveDto: CreateShelveDto ) {
    //     try {
    //         const code = await this.generateStorageCode(storageDto);

    //         const savedStorage = await this.storageRepo.save({
    //             ...storageDto, code
    //         });
    //         return {
    //             message: "Chemical created successfully!",
    //             data: savedStorage,
    //         }

    //     } catch (err) {
    //         if (
    //             err instanceof ConflictException ||
    //             err instanceof BadRequestException
    //         ) {
    //             throw err;
    //         }

    //         console.error(err);
    //         throw new InternalServerErrorException(
    //             'Failed to create chemical',
    //         );
    //     }
    // }
}

