import { Injectable, ConflictException, InternalServerErrorException, BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { StorageEntity } from './entities/storage.entity.js';
import { CreateStorageDto } from './dto/create-storage.dto.js';
import { ShelvesEntity } from './entities/shelves.entity.js';
import { StorageType } from './enum/storage.enum.js';
import { CreateShelveDto } from './dto/create-shelves.dto.js';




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

    async generateShelfNumber(dto: CreateShelveDto) {

    }

    async createStorage(storageDto: CreateStorageDto) {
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
                const savedStorage = await storageRepo.save({
                    ...storageDto,
                    code,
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


                return {
                    message: 'Storage created successfully!',
                    data: {
                        storage: savedStorage,
                        shelves: savedShelves,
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

