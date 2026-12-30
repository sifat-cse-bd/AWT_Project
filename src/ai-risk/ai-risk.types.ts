export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN';

export interface RiskSuggestion {
  riskLevel: RiskLevel;
  reasons: string[];
  precautions: string[];
  missingInformation: string[];
}

export interface RiskAssessmentInput {
  purpose: string;
  procedure: string;
  temperatureC?: number;
  pressureKpa?: number;
  chemicals: Array<{ registryId: string; quantity?: number; unit?: string }>;
  equipment: string[];
}

export const AI_RISK_PROVIDER = Symbol('AI_RISK_PROVIDER');
export interface AiRiskProvider {
  assess(input: RiskAssessmentInput): Promise<RiskSuggestion>;
}
