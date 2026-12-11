import { orderByCriterion } from '../../scoring/domain/order-criteria';
import { scoreTargets } from '../../scoring/domain/scoring-engine';
import { ScoringParameter } from '../../scoring/domain/scoring-parameter';
import {
  CRITERION_CODES,
  CriterionCode,
  CriterionDefinition,
  CriterionInput,
  ScoreResult,
} from '../../scoring/domain/scoring.types';
import { FieldValue, Target } from '../../targets/domain/target';
import { InputSnapshot, NewCalculation, SnapshotField } from '../domain/calculation';

export function toDefinitions(parameters: readonly ScoringParameter[]): CriterionDefinition[] {
  return orderByCriterion(parameters).map((parameter) => ({
    code: parameter.criterion,
    weight: parameter.weight,
    active: parameter.active,
    rule: parameter.rule,
  }));
}

export function inputsFromTarget(target: Target): CriterionInput[] {
  return CRITERION_CODES.map((code) => toInput(code, fieldOf(target, code)));
}

export function inputsFromSnapshot(snapshot: InputSnapshot): CriterionInput[] {
  return CRITERION_CODES.map((code) => {
    const field = snapshotField(snapshot, code);
    return {
      code,
      value: field.value,
      origin: field.origin,
      sourceDate: field.obtainedAt,
      retrievalStatus: field.retrievalStatus,
    };
  });
}

export function scoreParameterSet(
  inputs: readonly CriterionInput[],
  parameters: readonly ScoringParameter[],
): ScoreResult {
  return scoreTargets(inputs, toDefinitions(parameters));
}

export function toNewCalculation(
  target: Target,
  parameters: readonly ScoringParameter[],
  result: ScoreResult,
): NewCalculation {
  const ordered = orderByCriterion(parameters);
  return {
    targetId: target.id,
    score: result.score,
    completeness: result.completeness,
    totalWeight: result.totalWeight,
    knownWeight: result.knownWeight,
    unknownWeight: result.unknownWeight,
    unavailableWeight: result.unavailableWeight,
    matchedWeight: result.matchedWeight,
    calculable: result.calculable,
    reason: result.reason,
    parametersVersion: Math.max(...ordered.map((parameter) => parameter.configVersion)),
    inputSnapshot: snapshotFromTarget(target),
    criteriaSnapshot: result.evaluatedCriteria,
    parametersSnapshot: toDefinitions(ordered),
  };
}

function snapshotFromTarget(target: Target): InputSnapshot {
  return {
    siren: target.siren,
    name: target.name,
    entityId: target.entityId,
    revenue: toSnapshotField(target.revenue),
    employeeCount: toSnapshotField(target.employeeCount),
    nafCode: toSnapshotField(target.nafCode),
    region: toSnapshotField(target.region),
    netIncome: toSnapshotField(target.netIncome),
  };
}

function toSnapshotField(field: FieldValue): SnapshotField {
  return {
    value: field.value,
    origin: field.origin,
    obtainedAt: field.obtainedAt,
    retrievalStatus: field.retrievalStatus,
  };
}

function toInput(code: CriterionCode, field: FieldValue): CriterionInput {
  return {
    code,
    value: field.value,
    origin: field.origin,
    sourceDate: field.obtainedAt,
    retrievalStatus: field.retrievalStatus,
  };
}

function fieldOf(target: Target, code: CriterionCode): FieldValue {
  switch (code) {
    case 'REVENUE':
      return target.revenue;
    case 'EMPLOYEE_COUNT':
      return target.employeeCount;
    case 'NAF_CODE':
      return target.nafCode;
    case 'REGION':
      return target.region;
    case 'NET_INCOME':
      return target.netIncome;
  }
}

function snapshotField(snapshot: InputSnapshot, code: CriterionCode): SnapshotField {
  switch (code) {
    case 'REVENUE':
      return snapshot.revenue;
    case 'EMPLOYEE_COUNT':
      return snapshot.employeeCount;
    case 'NAF_CODE':
      return snapshot.nafCode;
    case 'REGION':
      return snapshot.region;
    case 'NET_INCOME':
      return snapshot.netIncome;
  }
}
