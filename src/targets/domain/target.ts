import { DataOrigin, RetrievalStatus } from '../../scoring/domain/scoring.types';

export interface FieldValue {
  value: string | null;
  origin: DataOrigin | null;
  obtainedAt: Date | null;
  retrievalStatus: RetrievalStatus;
}

export interface Target {
  id: string;
  siren: string;
  name: string;
  entityId: string;
  revenue: FieldValue;
  employeeCount: FieldValue;
  nafCode: FieldValue;
  region: FieldValue;
  netIncome: FieldValue;
  latestScore: string | null;
  latestCompleteness: string | null;
  latestCalculatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewTarget {
  siren: string;
  name: string;
  entityId: string;
  revenue: FieldValue;
  employeeCount: FieldValue;
  nafCode: FieldValue;
  region: FieldValue;
  netIncome: FieldValue;
}

export interface LatestScoreUpdate {
  score: string | null;
  completeness: string;
  calculatedAt: Date;
}
