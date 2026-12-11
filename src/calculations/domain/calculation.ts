import {
  CriterionDefinition,
  DataOrigin,
  EvaluatedCriterion,
  RetrievalStatus,
} from '../../scoring/domain/scoring.types';

export interface SnapshotField {
  value: string | null;
  origin: DataOrigin | null;
  obtainedAt: Date | null;
  retrievalStatus: RetrievalStatus;
}

export interface InputSnapshot {
  siren: string;
  name: string;
  entityId: string;
  revenue: SnapshotField;
  employeeCount: SnapshotField;
  nafCode: SnapshotField;
  region: SnapshotField;
  netIncome: SnapshotField;
}

export interface CalculationRecord {
  id: string;
  targetId: string;
  score: string | null;
  completeness: string;
  totalWeight: string;
  knownWeight: string;
  unknownWeight: string;
  unavailableWeight: string;
  matchedWeight: string;
  calculable: boolean;
  reason: string | null;
  parametersVersion: number;
  inputSnapshot: InputSnapshot;
  criteriaSnapshot: EvaluatedCriterion[];
  parametersSnapshot: CriterionDefinition[];
  calculatedAt: Date;
}

export type NewCalculation = Omit<CalculationRecord, 'id' | 'calculatedAt'>;
