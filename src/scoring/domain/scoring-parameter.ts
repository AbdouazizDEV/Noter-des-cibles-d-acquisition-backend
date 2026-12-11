import { ComparisonRule, CriterionCode } from './scoring.types';

export interface ScoringParameter {
  id: string;
  criterion: CriterionCode;
  weight: string;
  active: boolean;
  rule: ComparisonRule;
  configVersion: number;
  updatedAt: Date;
}

export interface NewScoringParameter {
  criterion: CriterionCode;
  weight: string;
  active: boolean;
  rule: ComparisonRule;
  configVersion: number;
}
