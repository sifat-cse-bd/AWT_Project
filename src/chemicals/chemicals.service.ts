import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { CreateChemicalDto } from './dtos/create-chemical.dto.js';
import { UpdateChemicalDto } from './dtos/update-chemical.dto.js';
import { AddChemicalHazardTagsDto } from './dtos/add-chemical-hazard-tags.dto.js';
import { ResponseDto } from './dtos/response.dto.js';
import { PaginationDto } from './dtos/pagination.dto.js';
import { ChemicalEntity } from './entities/chemical.entity.js';
import { ChemicalHazardTagEntity } from './entities/chemical-hazard-tag.entity.js';
import {
  MeasuringUnit,
  PhysicalState,
  StockStatus,
} from './enums/chemical.enum.js';
import { HazardTagEntity } from '../safety/entities/hazard-tag.entity.js';

@Injectable()
export class ChemicalsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ChemicalEntity)
    private readonly chemicalRepository: Repository<ChemicalEntity>,
    @InjectRepository(HazardTagEntity)
    private readonly hazardTagRepository: Repository<HazardTagEntity>,
  ) {}

  private assertNotPastDate(dateStr?: string): void {
    if (!dateStr) return;
    const currentDate = new Date().toLocaleDateString('en-CA');
    if (dateStr < currentDate) {
      throw new BadRequestException(
        'Please ensure expiry date is not in the past',
      );
    }
  }

  private resolveDefaultUnit(
    physicalState: PhysicalState,
    unit?: MeasuringUnit,
  ): MeasuringUnit {
    if (unit) return unit;
    if (physicalState === PhysicalState.SOLID) return MeasuringUnit.G;
    if (physicalState === PhysicalState.GAS) return MeasuringUnit.L;
    return MeasuringUnit.ML;
  }

  async generateId(): Promise<string> {
    try {
      const existingId = await this.chemicalRepository.find({
        select: { id: true },
        order: { id: 'DESC' },
        take: 1,
      });

      if (existingId.length > 0) {
        const parts = existingId[0].id.split('-');
        const lastNumber = Number(parts[1]);

        if (!Number.isNaN(lastNumber)) {
          return `CHM-${String(lastNumber + 1).padStart(4, '0')}`;
        }
      }

      return 'CHM-1001';
    } catch (error) {
      console.error('Failed to generate chemical ID:', error);
      throw new InternalServerErrorException('Could not generate chemical ID');
    }
  }

  // Create (keeps old functionality + transaction, CAS check, hazard tags, PG error codes)
  async createChemical(dto: CreateChemicalDto): Promise<ChemicalEntity> {
    this.assertNotPastDate((dto as CreateChemicalDto & { expiryDate?: string }).expiryDate);

    const hazardTagCodes = dto.hazardTagCodes ?? [];

    return this.dataSource.transaction(async (manager) => {
      const chemicalRepo = manager.getRepository(ChemicalEntity);
      const hazardTagRepo = manager.getRepository(HazardTagEntity);
      const chemicalHazardTagRepo = manager.getRepository(ChemicalHazardTagEntity);

      const tags =
        hazardTagCodes.length > 0
          ? await hazardTagRepo.find({ where: { code: In(hazardTagCodes) } })
          : [];

      if (tags.length !== hazardTagCodes.length) {
        throw new BadRequestException(
          'One or more hazard tags are not registered. Fetch the available tags and retry.',
        );
      }

      const duplicateCas = await chemicalRepo.findOne({
        where: { casNumber: dto.casNumber },
      });
      if (duplicateCas) {
        throw new ConflictException(
          `CAS number ${dto.casNumber} is already registered.`,
        );
      }

      const id = await this.generateId();
      if (!id) {
        throw new NotFoundException('Id not found to save');
      }

      try {
        const chemical = chemicalRepo.create({
          id,
          name: dto.name,
          synonyms: dto.synonyms ?? [],
          casNumber: dto.casNumber,
          chemicalFormula: dto.chemicalFormula ?? null,
          concentration: dto.concentration ?? null,
          sdsSummary: dto.sdsSummary ?? null,
          hazardDataVerified: false,
          physicalState: dto.physicalState,
          storageCategory: dto.storageCategory,
          lightSensitive: dto.lightSensitive ?? false,
          minTempReq: dto.minTempReq ?? null,
          maxTempReq: dto.maxTempReq ?? null,
          unit: this.resolveDefaultUnit(dto.physicalState, dto.unit),
          minThreshold: dto.minThreshold ?? 0,
          totalStockVolume: 0,
          stockStatus: StockStatus.OUT_OF_STOCK,
          description: dto.description ?? null,
        });

        const savedChemical = await chemicalRepo.save(chemical);

        if (tags.length > 0) {
          await chemicalHazardTagRepo.save(
            tags.map((tag) => ({
              chemicalId: savedChemical.id,
              hazardTagId: tag.id,
            })),
          );
        }

        return chemicalRepo.findOneOrFail({
          where: { id: savedChemical.id },
          relations: { hazardTags: { hazardTag: true } },
        });
      } catch (error: any) {
        if (
          error instanceof BadRequestException ||
          error instanceof ConflictException ||
          error instanceof NotFoundException
        ) {
          throw error;
        }
        if (error?.code === '23505') {
          throw new ConflictException(
            'Duplicate Conflict: Chemical already exists.',
          );
        }
        if (error?.code === '23514') {
          throw new BadRequestException('Inputs violate database constraints.');
        }
        throw new InternalServerErrorException('Internal server error');
      }
    });
  }

  // Alias for compatibility with updated controller naming
  create(dto: CreateChemicalDto): Promise<ChemicalEntity> {
    return this.createChemical(dto);
  }

  // Read list (preserves pagination + 404 when empty + hazardTags relation)
  async getChemicalsList({
    page = 1,
    limit = 10,
  }: PaginationDto): Promise<ChemicalEntity[]> {
    const [list] = await this.chemicalRepository.findAndCount({
      relations: { hazardTags: { hazardTag: true } },
      order: { id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    if (list.length === 0) {
      throw new NotFoundException('List is empty');
    }
    return list;
  }

  findAll(): Promise<ChemicalEntity[]> {
    return this.chemicalRepository.find({
      relations: { hazardTags: { hazardTag: true } },
      order: { name: 'ASC' },
    });
  }

  // Read one (preserves 404 + hazardTags relation)
  async getChemicalById(id: string): Promise<ChemicalEntity> {
    const chemical = await this.chemicalRepository.findOne({
      where: { id },
      relations: { hazardTags: { hazardTag: true } },
    });

    if (!chemical) {
      throw new NotFoundException(`Chemical with ID: ${id} not found`);
    }
    return chemical;
  }

  findOne(id: string): Promise<ChemicalEntity> {
    return this.getChemicalById(id);
  }

  // Update (preserves expiry check, CAS duplicate guard, PG error mapping)
  async updateChemical(
    id: string,
    dto: UpdateChemicalDto,
  ): Promise<ChemicalEntity> {
    const chemical = await this.getChemicalById(id);
    this.assertNotPastDate(
      (dto as UpdateChemicalDto & { expiryDate?: string }).expiryDate,
    );

    const { hazardTagCodes, ...chemicalFields } =
      dto as UpdateChemicalDto & { hazardTagCodes?: string[] };

    if (
      chemicalFields.casNumber &&
      chemicalFields.casNumber !== chemical.casNumber
    ) {
      const duplicateCas = await this.chemicalRepository.findOne({
        where: { casNumber: chemicalFields.casNumber },
      });
      if (duplicateCas) {
        throw new ConflictException(
          `CAS number ${chemicalFields.casNumber} is already registered.`,
        );
      }
    }

    Object.assign(chemical, chemicalFields);

    try {
      await this.chemicalRepository.save(chemical);

      if (hazardTagCodes && hazardTagCodes.length > 0) {
        await this.addHazardTags(id, { hazardTagCodes });
      }

      return this.getChemicalById(id);
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      if (error?.code === '23505') {
        throw new ConflictException(
          'Duplicate Conflict: Chemical already exists.',
        );
      }
      if (error?.code === '23514') {
        throw new BadRequestException('Inputs violate database constraints.');
      }
      throw new InternalServerErrorException('Internal server error');
    }
  }

  // Soft delete (preserves compliance soft-delete behavior with string ID)
  async softDeleteChemical(id: string): Promise<ResponseDto> {
    const result = await this.chemicalRepository.softDelete(id);
    if (!result.affected) {
      throw new NotFoundException(`Chemical with ID: ${id} not found`);
    }
    return { message: `Chemical with ID:${id} has been removed` };
  }

  async addHazardTags(
    chemicalId: string,
    dto: AddChemicalHazardTagsDto,
  ): Promise<ChemicalEntity> {
    return this.dataSource.transaction(async (manager) => {
      const chemicalRepo = manager.getRepository(ChemicalEntity);
      const chemical = await chemicalRepo.findOne({ where: { id: chemicalId } });
      if (!chemical) {
        throw new NotFoundException(`Chemical ${chemicalId} was not found.`);
      }

      const tags = await manager.getRepository(HazardTagEntity).find({
        where: { code: In(dto.hazardTagCodes) },
      });
      if (tags.length !== dto.hazardTagCodes.length) {
        throw new BadRequestException(
          'One or more hazard tags are not registered. Fetch the available tags and retry.',
        );
      }

      await manager.getRepository(ChemicalHazardTagEntity).upsert(
        tags.map((tag) => ({
          chemicalId,
          hazardTagId: tag.id,
        })),
        ['chemicalId', 'hazardTagId'],
      );

      await chemicalRepo.update(
        { id: chemicalId },
        { hazardDataVerified: false },
      );

      return chemicalRepo.findOneOrFail({
        where: { id: chemicalId },
        relations: { hazardTags: { hazardTag: true } },
      });
    });
  }

  async findHazardTags(): Promise<HazardTagEntity[]> {
    return this.hazardTagRepository.find({ order: { code: 'ASC' } });
  }
}