export const CRITERION_CODES = [
  'REVENUE',
  'EMPLOYEE_COUNT',
  'NAF_CODE',
  'REGION',
  'NET_INCOME',
] as const;

export type CriterionCode = (typeof CRITERION_CODES)[number];

export type MatchStatus = 'MATCH' | 'NO_MATCH' | 'UNKNOWN' | 'UNAVAILABLE';

export type DataOrigin = 'CSV' | 'REGISTRY';

export type RetrievalStatus = 'PRESENT' | 'MISSING' | 'UNAVAILABLE';

export type ComparisonRule =
  | { type: 'BETWEEN_INCLUSIVE'; min: string; max: string }
  | { type: 'STARTS_WITH_ANY'; prefixes: string[] }
  | { type: 'EQUALS'; expected: string }
  | { type: 'GREATER_THAN'; threshold: string };

export interface CriterionDefinition {
  code: CriterionCode;
  weight: string;
  active: boolean;
  rule: ComparisonRule;
}

export interface CriterionInput {
  code: CriterionCode;
  value: string | null;
  origin: DataOrigin | null;
  sourceDate: Date | null;
  retrievalStatus: RetrievalStatus;
}

export interface EvaluatedCriterion {
  criterion: CriterionCode;
  value: string | null;
  status: MatchStatus;
  weight: string;
  origin: DataOrigin | null;
  sourceDate: Date | null;
}

export interface ScoreResult {
  score: string | null;
  completeness: string;
  totalWeight: string;
  knownWeight: string;
  unknownWeight: string;
  unavailableWeight: string;
  matchedWeight: string;
  calculable: boolean;
  reason: string | null;
  evaluatedCriteria: EvaluatedCriterion[];
}
