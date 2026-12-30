import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { StorageEntity } from '../storage/entities/storage.entity.js';
import { StorageItemEntity } from './entities/storage-item.entity.js';
import { IncompatibilityRuleEntity } from './entities/incompatibility-rule.entity.js';
import { ChemicalPairOverrideEntity } from './entities/chemical-pair-override.entity.js';
import { SafetyOverrideLogEntity } from './entities/safety-override-log.entity.js';
import {
  CabinetType,
  CompatibilitySeverity,
  HazardCategory,
  HazardTagCode,
} from './enums/compatibility.enum.js';
import {
  CompatibilityChemical,
  CompatibilityConflict,
  PairCompatibilityResult,
  PairOverrideDefinition,
  RuleDefinition,
  StorageCompatibilityResult,
} from './compatibility.types.js';

const severityRank: Record<CompatibilitySeverity, number> = {
  [CompatibilitySeverity.SAFE]: 0,
  [CompatibilitySeverity.CAUTION]: 1,
  [CompatibilitySeverity.DANGER]: 2,
  [CompatibilitySeverity.CRITICAL_BLOCK]: 3,
};

const relevantHazards = new Set<string>(Object.values(HazardTagCode));

@Injectable()
export class CompatibilityEngineService {
  constructor(
    @InjectRepository(ChemicalEntity)
    private readonly chemicalRepository: Repository<ChemicalEntity>,
    @InjectRepository(IncompatibilityRuleEntity)
    private readonly ruleRepository: Repository<IncompatibilityRuleEntity>,
    @InjectRepository(ChemicalPairOverrideEntity)
    private readonly overrideRepository: Repository<ChemicalPairOverrideEntity>,
    @InjectRepository(StorageEntity)
    private readonly storageRepository: Repository<StorageEntity>,
    @InjectRepository(StorageItemEntity)
    private readonly storageItemRepository: Repository<StorageItemEntity>,
    @InjectRepository(SafetyOverrideLogEntity)
    private readonly auditRepository: Repository<SafetyOverrideLogEntity>,
  ) {}

  static evaluatePair(
    chemicalA: CompatibilityChemical,
    chemicalB: CompatibilityChemical,
    rules: RuleDefinition[],
    pairOverride?: PairOverrideDefinition,
  ): PairCompatibilityResult {
    let conflicts: CompatibilityConflict[] = [];

    const firstTags = new Set(chemicalA.tags);
    const secondTags = new Set(chemicalB.tags);
    const matched = new Set<string>();
    for (const rule of rules) {
      const forward = firstTags.has(rule.tagACode) && secondTags.has(rule.tagBCode);
      const reverse = firstTags.has(rule.tagBCode) && secondTags.has(rule.tagACode);
      const key = [rule.tagACode, rule.tagBCode].sort().join('|');
      if ((forward || reverse) && !matched.has(key)) {
        matched.add(key);
        conflicts.push({
          conflictingChemical: { id: chemicalB.id, name: chemicalB.name, cas: chemicalB.casNumber ?? null },
          matchedRule: `${rule.tagACode} + ${rule.tagBCode}`,
          severity: rule.severity,
          hazardCategory: rule.hazardCategory,
          reason: rule.reactionSummary,
          recommendation: rule.storageRecommendation,
        });
      }
    }

    const baselineSeverity = conflicts.reduce<CompatibilitySeverity>(
      (highest, conflict) => severityRank[conflict.severity] > severityRank[highest] ? conflict.severity : highest,
      CompatibilitySeverity.SAFE,
    );
    if (pairOverride && baselineSeverity !== CompatibilitySeverity.CRITICAL_BLOCK) {
      conflicts = pairOverride.severity === CompatibilitySeverity.SAFE ? [] : [{
        conflictingChemical: null,
        matchedRule: 'SPECIFIC CHEMICAL PAIR OVERRIDE',
        severity: pairOverride.severity,
        hazardCategory: HazardCategory.GENERAL,
        reason: pairOverride.reason,
        recommendation: pairOverride.recommendation,
      }];
    }

    if (!chemicalA.hazardDataVerified || !chemicalB.hazardDataVerified) {
      conflicts.push({
        conflictingChemical: {
          id: chemicalB.id,
          name: chemicalB.name,
          cas: chemicalB.casNumber ?? null,
        },
        matchedRule: 'REGISTRY VERIFICATION REQUIRED',
        severity: CompatibilitySeverity.CAUTION,
        hazardCategory: HazardCategory.GENERAL,
        reason:
          '[UNVERIFIED - CHECK SDS] Hazard tags for one or both chemicals have not been verified.',
        recommendation:
          'Review the current SDS and verify hazard tags before relying on compatibility results.',
      });
    }

    const highestSeverity = conflicts.reduce(
      (highest, conflict) =>
        severityRank[conflict.severity] > severityRank[highest]
          ? conflict.severity
          : highest,
      CompatibilitySeverity.SAFE,
    );

    return {
      chemicalA: {
        id: chemicalA.id,
        name: chemicalA.name,
        cas: chemicalA.casNumber ?? null,
      },
      chemicalB: {
        id: chemicalB.id,
        name: chemicalB.name,
        cas: chemicalB.casNumber ?? null,
      },
      allowed: highestSeverity !== CompatibilitySeverity.CRITICAL_BLOCK,
      requiresReview: highestSeverity === CompatibilitySeverity.DANGER,
      highestSeverity,
      conflicts,
    };
  }

  async lookupChemical(query: string): Promise<ChemicalEntity | null> {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return null;

    const chemicals = await this.chemicalRepository.find({
      relations: { hazardTags: { hazardTag: true } },
    });

    return (
      chemicals.find((chemical) => {
        const names = [
          chemical.name,
          chemical.id,
          chemical.casNumber ?? '',
          ...(chemical.synonyms ?? []),
        ];
        return names.some((name) => name.toLocaleLowerCase() === normalized);
      }) ?? null
    );
  }

  async listChemicals(): Promise<ChemicalEntity[]> {
    return this.chemicalRepository.find({
      relations: { hazardTags: { hazardTag: true } },
      order: { name: 'ASC' },
    });
  }

  async listLocations(): Promise<StorageEntity[]> {
    return this.storageRepository.find({
      order: { name: 'ASC' },
    });
  }

  async checkPairCompatibility(
    chemicalAId: string,
    chemicalBId: string,
  ): Promise<PairCompatibilityResult> {
    const chemicalA = await this.getChemical(chemicalAId);
    const chemicalB = await this.getChemical(chemicalBId);
    const overrides = await this.overrideRepository.find({
      where: [
        { chemicalAId, chemicalBId },
        { chemicalAId: chemicalBId, chemicalBId: chemicalAId },
      ],
    });
    const override = overrides[0];
    const rules = await this.getRules();
    const result = CompatibilityEngineService.evaluatePair(
      this.toCompatibilityChemical(chemicalA),
      this.toCompatibilityChemical(chemicalB),
      rules,
      override
        ? {
            severity: override.severity,
            reason: override.reason,
            recommendation: override.recommendation,
          }
        : undefined,
    );

    await this.recordWarnings(
      result.conflicts,
      chemicalA.id,
      chemicalB.id,
      null,
    );
    return result;
  }

  async checkStorageCompatibility(
    chemicalId: string,
    locationId: string,
  ): Promise<StorageCompatibilityResult> {
    const chemical = await this.getChemical(chemicalId);
    const location = await this.storageRepository.findOne({
      where: { id: locationId },
    });
    if (!location)
      throw new NotFoundException(
        `Storage location ${locationId} was not found.`,
      );

    const conflicts = await this.evaluateLocation(chemical, location);
    const highestSeverity = this.getHighestSeverity(conflicts);
    const suggestedSafeLocations: Array<{ locationId: string; name: string }> =
      [];
    const locations = await this.storageRepository.find();

    for (const candidate of locations) {
      if (candidate.id === location.id) continue;
      const candidateConflicts = await this.evaluateLocation(
        chemical,
        candidate,
      );
      if (candidateConflicts.length === 0) {
        suggestedSafeLocations.push({
          locationId: candidate.id,
          name: candidate.name,
        });
      }
    }

    await this.recordWarnings(conflicts, chemical.id, null, location.id);
    return {
      allowed: highestSeverity !== CompatibilitySeverity.CRITICAL_BLOCK,
      requiresReview: highestSeverity === CompatibilitySeverity.DANGER,
      highestSeverity,
      conflicts,
      suggestedSafeLocations,
    };
  }

  async suggestSafeStorage(
    chemicalId: string,
  ): Promise<Array<{ locationId: string; name: string }>> {
    const chemical = await this.getChemical(chemicalId);
    const locations = await this.storageRepository.find();
    const suggestions: Array<{ locationId: string; name: string }> = [];

    for (const location of locations) {
      if ((await this.evaluateLocation(chemical, location)).length === 0) {
        suggestions.push({ locationId: location.id, name: location.name });
      }
    }

    return suggestions;
  }

  async resolveLocation(query: string): Promise<StorageEntity | null> {
    const normalized = query.trim().toLocaleLowerCase();
    const locations = await this.storageRepository.find();
    return (
      locations.find(
        (location) =>
          location.id.toLocaleLowerCase() === normalized ||
          location.code.toLocaleLowerCase() === normalized ||
          location.name.toLocaleLowerCase() === normalized,
      ) ?? null
    );
  }

  private async getChemical(id: string): Promise<ChemicalEntity> {
    const chemical = await this.chemicalRepository.findOne({
      where: [{ id }, { casNumber: id }],
      relations: { hazardTags: { hazardTag: true } },
    });
    if (!chemical)
      throw new NotFoundException(
        `Chemical ${id} was not found in the local registry.`,
      );
    return chemical;
  }

  private async getRules(): Promise<RuleDefinition[]> {
    const entities = await this.ruleRepository.find({
      relations: { tagA: true, tagB: true },
    });
    return entities.map((rule) => ({
      tagACode: rule.tagA.code,
      tagBCode: rule.tagB.code,
      severity: rule.severity,
      hazardCategory: rule.hazardCategory,
      reactionSummary: rule.reactionSummary,
      storageRecommendation: rule.storageRecommendation,
    }));
  }

  private toCompatibilityChemical(
    chemical: ChemicalEntity,
  ): CompatibilityChemical {
    return {
      id: chemical.id,
      name: chemical.name,
      casNumber: chemical.casNumber,
      hazardDataVerified: chemical.hazardDataVerified,
      tags: (chemical.hazardTags ?? [])
        .map((mapping) => mapping.hazardTag.code)
        .filter((code) => relevantHazards.has(code)),
    };
  }

  private async evaluateLocation(
    target: ChemicalEntity,
    location: StorageEntity,
  ): Promise<CompatibilityConflict[]> {
    const items = await this.storageItemRepository.find({
      where: { locationId: location.id },
      relations: { chemical: { hazardTags: { hazardTag: true } } },
    });
    const rules = await this.getRules();
    const conflicts: CompatibilityConflict[] = [];

    for (const item of items) {
      if (item.chemicalId === target.id) continue;
      const override = await this.overrideRepository.findOne({
        where: [
          { chemicalAId: target.id, chemicalBId: item.chemicalId },
          { chemicalAId: item.chemicalId, chemicalBId: target.id },
        ],
      });
      const result = CompatibilityEngineService.evaluatePair(
        this.toCompatibilityChemical(target),
        this.toCompatibilityChemical(item.chemical),
        rules,
        override
          ? {
              severity: override.severity,
              reason: override.reason,
              recommendation: override.recommendation,
            }
          : undefined,
      );
      conflicts.push(...result.conflicts);
    }

    if (!target.hazardDataVerified) {
      conflicts.push({
        conflictingChemical: null,
        matchedRule: 'REGISTRY VERIFICATION REQUIRED',
        severity: CompatibilitySeverity.CAUTION,
        hazardCategory: HazardCategory.GENERAL,
        reason:
          '[UNVERIFIED - CHECK SDS] Hazard tags for this chemical have not been verified.',
        recommendation:
          'Review the current SDS and verify hazard tags before relying on compatibility results.',
      });
    }

    conflicts.push(...this.getCabinetConflicts(target, location));
    return conflicts;
  }

  private getCabinetConflicts(
    chemical: ChemicalEntity,
    location: StorageEntity,
  ): CompatibilityConflict[] {
    const tags = new Set(this.toCompatibilityChemical(chemical).tags);
    const cabinet = location.cabinetType;
    if (!cabinet) return [];

    const incompatible =
      (cabinet === CabinetType.FLAMMABLE &&
        tags.has(HazardTagCode.STRONG_OXIDIZER)) ||
      (cabinet === CabinetType.OXIDIZER &&
        (tags.has(HazardTagCode.FLAMMABLE_LIQUID) ||
          tags.has(HazardTagCode.ORGANIC_MATERIAL))) ||
      (cabinet === CabinetType.ACID && tags.has(HazardTagCode.STRONG_BASE)) ||
      (cabinet === CabinetType.BASE &&
        (tags.has(HazardTagCode.INORGANIC_ACID) ||
          tags.has(HazardTagCode.ORGANIC_ACID)));

    if (!incompatible) return [];
    const hazardCategory =
      cabinet === CabinetType.ACID || cabinet === CabinetType.BASE
        ? HazardCategory.VIOLENT_EXOTHERMIC
        : HazardCategory.FIRE_EXPLOSION;
    return [
      {
        conflictingChemical: null,
        matchedRule: `${[...tags].join(' + ')} + ${cabinet} CABINET`,
        severity: CompatibilitySeverity.CRITICAL_BLOCK,
        hazardCategory,
        reason: `${chemical.name} is incompatible with the ${cabinet.toLocaleLowerCase()} cabinet classification.`,
        recommendation:
          'Use a cabinet classified for this chemical and verify the current SDS storage requirements.',
      },
    ];
  }

  private getHighestSeverity(
    conflicts: CompatibilityConflict[],
  ): CompatibilitySeverity {
    return conflicts.reduce<CompatibilitySeverity>(
      (highest, conflict) =>
        severityRank[conflict.severity] > severityRank[highest]
          ? conflict.severity
          : highest,
      CompatibilitySeverity.SAFE,
    );
  }

  private async recordWarnings(
    conflicts: CompatibilityConflict[],
    chemicalAId: string | null,
    chemicalBId: string | null,
    locationId: string | null,
  ): Promise<void> {
    const warningConflicts = conflicts.filter(
      ({ severity }) =>
        severity === CompatibilitySeverity.DANGER ||
        severity === CompatibilitySeverity.CRITICAL_BLOCK,
    );
    if (warningConflicts.length === 0) return;

    await this.auditRepository.save(
      warningConflicts.map((conflict) => ({
        chemicalAId,
        chemicalBId: conflict.conflictingChemical?.id ?? chemicalBId,
        locationId,
        userId: null,
        eventType: 'WARNING' as const,
        severity: conflict.severity,
        hazardCategory: conflict.hazardCategory,
        reason: conflict.reason,
        recommendation: conflict.recommendation,
        overrideReason: null,
      })),
    );
  }
}
