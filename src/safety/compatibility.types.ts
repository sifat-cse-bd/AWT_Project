import {
  CompatibilitySeverity,
  HazardCategory,
} from './enums/compatibility.enum.js';

export interface CompatibilityChemical {
  id: string;
  name: string;
  casNumber?: string | null;
  hazardDataVerified: boolean;
  tags: string[];
}

export interface RuleDefinition {
  tagACode: string;
  tagBCode: string;
  severity: CompatibilitySeverity;
  hazardCategory: HazardCategory;
  reactionSummary: string;
  storageRecommendation: string;
}

export interface PairOverrideDefinition {
  severity: CompatibilitySeverity;
  reason: string;
  recommendation: string;
}

export interface CompatibilityConflict {
  conflictingChemical: { id: string; name: string; cas: string | null } | null;
  matchedRule: string;
  severity: CompatibilitySeverity;
  hazardCategory: HazardCategory;
  reason: string;
  recommendation: string;
}

export interface PairCompatibilityResult {
  chemicalA: { id: string; name: string; cas: string | null };
  chemicalB: { id: string; name: string; cas: string | null };
  allowed: boolean;
  requiresReview: boolean;
  highestSeverity: CompatibilitySeverity;
  conflicts: CompatibilityConflict[];
}

export interface StorageCompatibilityResult {
  allowed: boolean;
  requiresReview: boolean;
  highestSeverity: CompatibilitySeverity;
  conflicts: CompatibilityConflict[];
  suggestedSafeLocations: Array<{ locationId: string; name: string }>;
}
