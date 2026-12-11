import { Calculation as CalculationRow, Prisma } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { formatScore, formatWeight } from '../../scoring/domain/decimal-format';
import { toComparisonRule } from '../../scoring/infrastructure/scoring-parameter.mapper';
import {
  ComparisonRule,
  CriterionCode,
  CriterionDefinition,
  DataOrigin,
  EvaluatedCriterion,
  MatchStatus,
  RetrievalStatus,
} from '../../scoring/domain/scoring.types';
import { CalculationRecord, InputSnapshot, NewCalculation, SnapshotField } from '../domain/calculation';

const CRITERIA = new Set<string>(['REVENUE', 'EMPLOYEE_COUNT', 'NAF_CODE', 'REGION', 'NET_INCOME']);
const MATCH_STATUSES = new Set<string>(['MATCH', 'NO_MATCH', 'UNKNOWN', 'UNAVAILABLE']);
const ORIGINS = new Set<string>(['CSV', 'REGISTRY']);
const RETRIEVAL = new Set<string>(['PRESENT', 'MISSING', 'UNAVAILABLE']);

export function toCalculation(row: CalculationRow): CalculationRecord {
  return {
    id: row.id,
    targetId: row.targetId,
    score: row.score === null ? null : formatScore(row.score.toString()),
    completeness: formatScore(row.completeness.toString()),
    totalWeight: formatWeight(row.totalWeight.toString()),
    knownWeight: formatWeight(row.knownWeight.toString()),
    unknownWeight: formatWeight(row.unknownWeight.toString()),
    unavailableWeight: formatWeight(row.unavailableWeight.toString()),
    matchedWeight: formatWeight(row.matchedWeight.toString()),
    calculable: row.calculable,
    reason: row.reason,
    parametersVersion: row.parametersVersion,
    inputSnapshot: parseInputSnapshot(row.inputSnapshot),
    criteriaSnapshot: parseCriteriaSnapshot(row.criteriaSnapshot),
    parametersSnapshot: parseParametersSnapshot(row.parametersSnapshot),
    calculatedAt: row.calculatedAt,
  };
}

export function toCalculationCreate(
  calculation: NewCalculation,
): Prisma.CalculationUncheckedCreateInput {
  return {
    targetId: calculation.targetId,
    score: calculation.score === null ? null : new Prisma.Decimal(formatScore(calculation.score)),
    completeness: new Prisma.Decimal(formatScore(calculation.completeness)),
    totalWeight: new Prisma.Decimal(formatWeight(calculation.totalWeight)),
    knownWeight: new Prisma.Decimal(formatWeight(calculation.knownWeight)),
    unknownWeight: new Prisma.Decimal(formatWeight(calculation.unknownWeight)),
    unavailableWeight: new Prisma.Decimal(formatWeight(calculation.unavailableWeight)),
    matchedWeight: new Prisma.Decimal(formatWeight(calculation.matchedWeight)),
    calculable: calculation.calculable,
    reason: calculation.reason,
    parametersVersion: calculation.parametersVersion,
    inputSnapshot: serializeInput(calculation.inputSnapshot),
    criteriaSnapshot: calculation.criteriaSnapshot.map(serializeCriterion),
    parametersSnapshot: calculation.parametersSnapshot as unknown as Prisma.InputJsonValue,
  };
}

function serializeInput(snapshot: InputSnapshot): Prisma.InputJsonObject {
  return {
    siren: snapshot.siren,
    name: snapshot.name,
    entityId: snapshot.entityId,
    revenue: serializeField(snapshot.revenue),
    employeeCount: serializeField(snapshot.employeeCount),
    nafCode: serializeField(snapshot.nafCode),
    region: serializeField(snapshot.region),
    netIncome: serializeField(snapshot.netIncome),
  };
}

function serializeField(field: SnapshotField): Prisma.InputJsonObject {
  return {
    value: field.value,
    origin: field.origin,
    obtainedAt: field.obtainedAt?.toISOString() ?? null,
    retrievalStatus: field.retrievalStatus,
  };
}

function serializeCriterion(criterion: EvaluatedCriterion): Prisma.InputJsonObject {
  return {
    criterion: criterion.criterion,
    value: criterion.value,
    status: criterion.status,
    weight: criterion.weight,
    origin: criterion.origin,
    sourceDate: criterion.sourceDate?.toISOString() ?? null,
  };
}

export function parseInputSnapshot(value: Prisma.JsonValue): InputSnapshot {
  const record = asRecord(value, 'instantané des entrées');
  return {
    siren: readRequiredString(record, 'siren'),
    name: readRequiredString(record, 'name'),
    entityId: readRequiredString(record, 'entityId'),
    revenue: parseField(record.revenue, 'revenue'),
    employeeCount: parseField(record.employeeCount, 'employeeCount'),
    nafCode: parseField(record.nafCode, 'nafCode'),
    region: parseField(record.region, 'region'),
    netIncome: parseField(record.netIncome, 'netIncome'),
  };
}

export function parseCriteriaSnapshot(value: Prisma.JsonValue): EvaluatedCriterion[] {
  if (!Array.isArray(value)) {
    throw new PersistenceError("L'instantané des critères est illisible.");
  }
  return value.map((item) => {
    const record = asRecord(item, 'critère évalué');
    const criterion = readRequiredString(record, 'criterion');
    const status = readRequiredString(record, 'status');
    if (!CRITERIA.has(criterion) || !MATCH_STATUSES.has(status)) {
      throw new PersistenceError("L'instantané des critères contient une valeur inconnue.");
    }
    return {
      criterion: criterion as CriterionCode,
      value: readNullableString(record, 'value'),
      status: status as MatchStatus,
      weight: readRequiredString(record, 'weight'),
      origin: readOrigin(record.origin),
      sourceDate: readDate(record.sourceDate, 'sourceDate'),
    };
  });
}

export function parseParametersSnapshot(value: Prisma.JsonValue): CriterionDefinition[] {
  if (!Array.isArray(value)) {
    throw new PersistenceError("L'instantané des paramètres est illisible.");
  }
  return value.map((item) => {
    const record = asRecord(item, 'paramètre');
    const code = readRequiredString(record, 'code');
    if (!CRITERIA.has(code) || typeof record.active !== 'boolean') {
      throw new PersistenceError("L'instantané des paramètres contient une valeur inconnue.");
    }
    return {
      code: code as CriterionCode,
      weight: readRequiredString(record, 'weight'),
      active: record.active,
      rule: parseRule(record.rule),
    };
  });
}

function parseField(value: Prisma.JsonValue | undefined, label: string): SnapshotField {
  const record = asRecord(value, label);
  const retrievalStatus = readRequiredString(record, 'retrievalStatus');
  if (!RETRIEVAL.has(retrievalStatus)) {
    throw new PersistenceError(`Le statut de récupération de ${label} est inconnu.`);
  }
  return {
    value: readNullableString(record, 'value'),
    origin: readOrigin(record.origin),
    obtainedAt: readDate(record.obtainedAt, label),
    retrievalStatus: retrievalStatus as RetrievalStatus,
  };
}

function parseRule(value: Prisma.JsonValue | undefined): ComparisonRule {
  const record = asRecord(value, 'règle');
  return toComparisonRule(readRequiredString(record, 'type'), record);
}

function readOrigin(value: Prisma.JsonValue | undefined): DataOrigin | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string' || !ORIGINS.has(value)) {
    throw new PersistenceError("L'origine stockée est inconnue.");
  }
  return value as DataOrigin;
}

function readDate(value: Prisma.JsonValue | undefined, label: string): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new PersistenceError(`La date de ${label} est illisible.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new PersistenceError(`La date de ${label} est illisible.`);
  }
  return date;
}

function asRecord(value: Prisma.JsonValue | undefined, label: string): Prisma.JsonObject {
  if (value === null || value === undefined || typeof value !== 'object' || Array.isArray(value)) {
    throw new PersistenceError(`L'instantané « ${label} » est illisible.`);
  }
  return value;
}

function readRequiredString(record: Prisma.JsonObject, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new PersistenceError(`Le champ ${key} de l'instantané est manquant.`);
  }
  return value;
}

function readNullableString(record: Prisma.JsonObject, key: string): string | null {
  const value = record[key];
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new PersistenceError(`Le champ ${key} de l'instantané est illisible.`);
  }
  return value;
}
