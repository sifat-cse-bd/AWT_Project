import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { UpsertChemicalPairOverrideDto } from './dto/upsert-chemical-pair-override.dto.js';
import { SafetyWarningPaginationDto } from './dto/safety-warning-pagination.dto.js';
import { VerifyChemicalHazardDto } from './dto/verify-chemical-hazard.dto.js';
import { ChemicalPairOverrideEntity } from './entities/chemical-pair-override.entity.js';
import { SafetyOverrideLogEntity } from './entities/safety-override-log.entity.js';
import { HazardCategory } from './enums/compatibility.enum.js';

@Injectable()
export class SafetyAdminService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
    @InjectRepository(ChemicalEntity)
    private readonly chemicals: Repository<ChemicalEntity>,
    @InjectRepository(ChemicalPairOverrideEntity)
    private readonly overrides: Repository<ChemicalPairOverrideEntity>,
    @InjectRepository(SafetyOverrideLogEntity)
    private readonly warnings: Repository<SafetyOverrideLogEntity>,
  ) {}

  async verifyChemicalHazards(
    chemicalId: string,
    dto: VerifyChemicalHazardDto,
    actor: AuthUser,
  ) {
    const chemical = await this.chemicals.findOne({ where: { id: chemicalId } });
    if (!chemical) throw new NotFoundException(`Chemical ${chemicalId} was not found.`);

    return this.dataSource.transaction(async (manager) => {
      await manager.getRepository(ChemicalEntity).update(
        { id: chemicalId },
        { hazardDataVerified: dto.verified },
      );
      await this.auditService.logAction(
        manager,
        dto.verified ? 'VERIFY_CHEMICAL_HAZARDS' : 'UNVERIFY_CHEMICAL_HAZARDS',
        actor.userId,
        chemicalId,
        { note: dto.note ?? null },
        { updatedAt: new Date() },
      );
      return manager.getRepository(ChemicalEntity).findOneOrFail({
        where: { id: chemicalId },
        relations: { hazardTags: { hazardTag: true } },
      });
    });
  }

  async upsertPairOverride(dto: UpsertChemicalPairOverrideDto, actor: AuthUser) {
    if (dto.chemicalAId === dto.chemicalBId) {
      throw new BadRequestException('A chemical cannot override its compatibility with itself.');
    }
    const ids = [dto.chemicalAId, dto.chemicalBId].sort();
    const [chemicalA, chemicalB] = await Promise.all(
      ids.map((id) => this.chemicals.findOne({ where: { id } })),
    );
    if (!chemicalA || !chemicalB) {
      throw new NotFoundException('Both chemicals must exist in the local registry.');
    }

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ChemicalPairOverrideEntity);
      let override = await repo.findOne({
        where: { chemicalAId: ids[0], chemicalBId: ids[1] },
      });
      const previous = override
        ? { severity: override.severity, reason: override.reason, recommendation: override.recommendation }
        : null;
      override = repo.create({
        ...(override ? { id: override.id } : {}),
        chemicalAId: ids[0],
        chemicalBId: ids[1],
        severity: dto.severity,
        reason: dto.reason,
        recommendation: dto.recommendation,
      });
      const saved = await repo.save(override);
      await manager.getRepository(SafetyOverrideLogEntity).save({
        chemicalAId: ids[0], chemicalBId: ids[1], locationId: null,
        userId: actor.userId, eventType: 'OVERRIDE', severity: dto.severity,
        hazardCategory: HazardCategory.GENERAL, reason: dto.reason,
        recommendation: dto.recommendation, overrideReason: dto.reason,
      });
      await this.auditService.logAction(manager, 'UPSERT_CHEMICAL_PAIR_OVERRIDE', actor.userId,
        saved.id, { previous, current: dto }, { updatedAt: new Date() });
      return saved;
    });
  }

  async removePairOverride(id: string, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ChemicalPairOverrideEntity);
      const override = await repo.findOne({ where: { id } });
      if (!override) throw new NotFoundException(`Chemical pair override ${id} was not found.`);
      await repo.remove(override);
      await this.auditService.logAction(manager, 'DELETE_CHEMICAL_PAIR_OVERRIDE', actor.userId,
        id, { chemicalAId: override.chemicalAId, chemicalBId: override.chemicalBId }, { deletedAt: new Date() });
      return { message: 'Chemical pair override removed.', id };
    });
  }

  async listPairOverrides() {
    return this.overrides.find({ order: { chemicalAId: 'ASC', chemicalBId: 'ASC' } });
  }

  async listWarnings({ page, limit }: SafetyWarningPaginationDto) {
    const [data, total] = await this.warnings.findAndCount({
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }
}
