import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CompatibilityEngineService } from './compatibility-engine.service.js';
import {
  PairCompatibilityResult,
  StorageCompatibilityResult,
} from './compatibility.types.js';
import { CompatibilitySeverity } from './enums/compatibility.enum.js';

interface ChemicalLookupResult {
  id: string;
  name: string;
  casNumber?: string | null;
}

export interface SafetyCompatibilityTools {
  lookupChemical(query: string): Promise<ChemicalLookupResult | null>;
  listChemicals(): Promise<
    Array<{
      id: string;
      name: string;
      casNumber?: string | null;
      synonyms: string[];
      hazardDataVerified: boolean;
    }>
  >;
  listLocations(): Promise<Array<{ id: string; name: string; code: string }>>;
  resolveLocation(
    query: string,
  ): Promise<{ id: string; name: string; code: string } | null>;
  checkPairCompatibility(
    chemicalAId: string,
    chemicalBId: string,
  ): Promise<PairCompatibilityResult>;
  checkStorageCompatibility(
    chemicalId: string,
    locationId: string,
  ): Promise<StorageCompatibilityResult>;
  suggestSafeStorage(
    chemicalId: string,
  ): Promise<Array<{ locationId: string; name: string }>>;
}

@Injectable()
export class SafetyAssistantService {
  constructor(
    @Inject(CompatibilityEngineService)
    private readonly compatibilityEngine: SafetyCompatibilityTools,
  ) {}

  lookupChemical(query: string) {
    return this.compatibilityEngine.lookupChemical(query);
  }

  async checkPairCompatibility(chemicalA: string, chemicalB: string) {
    const [resolvedA, resolvedB] = await Promise.all([
      this.requireChemical(chemicalA),
      this.requireChemical(chemicalB),
    ]);
    return this.compatibilityEngine.checkPairCompatibility(
      resolvedA.id,
      resolvedB.id,
    );
  }

  async checkStorageCompatibility(chemical: string, location: string) {
    const [resolvedChemical, resolvedLocation] = await Promise.all([
      this.requireChemical(chemical),
      this.compatibilityEngine.resolveLocation(location),
    ]);
    if (!resolvedLocation) {
      throw new NotFoundException(
        `Storage location ${location} was not found in the local registry.`,
      );
    }
    return this.compatibilityEngine.checkStorageCompatibility(
      resolvedChemical.id,
      resolvedLocation.id,
    );
  }

  async suggestSafeStorage(chemical: string) {
    const resolvedChemical = await this.requireChemical(chemical);
    return this.compatibilityEngine.suggestSafeStorage(resolvedChemical.id);
  }

  async answer(query: string) {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const [chemicals, locations] = await Promise.all([
      this.compatibilityEngine.listChemicals(),
      this.compatibilityEngine.listLocations(),
    ]);

    const matchedChemicals = chemicals
      .filter((chemical) =>
        [
          chemical.name,
          chemical.id,
          chemical.casNumber ?? '',
          ...(chemical.synonyms ?? []),
        ].some(
          (name) => name && normalizedQuery.includes(name.toLocaleLowerCase()),
        ),
      )
      .sort((a, b) => b.name.length - a.name.length);
    const matchedLocations = locations
      .filter((location) =>
        [location.name, location.code, location.id].some((name) =>
          normalizedQuery.includes(name.toLocaleLowerCase()),
        ),
      )
      .sort((a, b) => b.name.length - a.name.length);

    const chemicalA = matchedChemicals[0];
    const chemicalB = matchedChemicals.find(
      (chemical) => chemical.id !== chemicalA?.id,
    );
    const location = matchedLocations[0];

    if (!chemicalA) {
      return {
        verified: false,
        answer:
          '[UNVERIFIED - CHECK SDS] This chemical is not in the local registry. Do not infer compatibility. Register it with its CAS number and SDS-verified hazard tags before checking storage.',
      };
    }

    if (chemicalB) {
      const result = await this.compatibilityEngine.checkPairCompatibility(
        chemicalA.id,
        chemicalB.id,
      );
      return {
        verified: chemicalA.hazardDataVerified && chemicalB.hazardDataVerified,
        source: 'deterministic-compatibility-engine',
        summary: this.explainCompatibility(result),
        result,
      };
    }

    if (location) {
      const result = await this.compatibilityEngine.checkStorageCompatibility(
        chemicalA.id,
        location.id,
      );
      return {
        verified: chemicalA.hazardDataVerified,
        source: 'deterministic-compatibility-engine',
        summary: this.explainCompatibility(result),
        result,
      };
    }

    const suggestedSafeLocations =
      await this.compatibilityEngine.suggestSafeStorage(chemicalA.id);
    return {
      verified: chemicalA.hazardDataVerified,
      source: 'deterministic-compatibility-engine',
      chemical: {
        id: chemicalA.id,
        name: chemicalA.name,
        cas: chemicalA.casNumber ?? null,
      },
      summary:
        suggestedSafeLocations.length > 0
          ? `Registry locations without configured conflicts: ${suggestedSafeLocations.map(({ name }) => name).join(', ')}. Confirm current SDS and local procedures before storage.`
          : 'No conflict-free registry location was found. Do not infer a safe location; confirm current SDS and local procedures.',
      suggestedSafeLocations,
    };
  }

  private explainCompatibility(
    result: PairCompatibilityResult | StorageCompatibilityResult,
  ): string {
    const status =
      result.highestSeverity === CompatibilitySeverity.CRITICAL_BLOCK
        ? 'BLOCKED'
        : result.requiresReview
          ? 'REQUIRES REVIEW'
          : result.highestSeverity;
    const details =
      result.conflicts.length > 0
        ? result.conflicts
            .map((conflict) => {
              const counterpart = conflict.conflictingChemical
                ? ` with ${conflict.conflictingChemical.name}`
                : '';
              return `${conflict.severity}${counterpart}: ${conflict.reason} Recommendation: ${conflict.recommendation}`;
            })
            .join(' ')
        : 'No conflict was found in the configured rules or recorded cabinet conditions. This is not a guarantee of safety; confirm current SDS and local procedures.';
    const suggestions =
      'suggestedSafeLocations' in result
        ? result.suggestedSafeLocations.length > 0
          ? ` Suggested locations: ${result.suggestedSafeLocations.map(({ name }) => name).join(', ')}.`
          : ' No conflict-free registry location was found.'
        : '';
    return `${status} (${result.highestSeverity}). ${details}${suggestions}`;
  }

  private async requireChemical(query: string) {
    const chemical = await this.compatibilityEngine.lookupChemical(query);
    if (!chemical) {
      throw new NotFoundException(
        `[UNVERIFIED - CHECK SDS] ${query} is not in the local chemical registry. Register it with its CAS number and SDS-verified hazard tags.`,
      );
    }
    return chemical;
  }
}
