import { Prisma, ScoringParameter as ScoringParameterRow } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { formatWeight } from '../domain/decimal-format';
import { NewScoringParameter, ScoringParameter } from '../domain/scoring-parameter';
import { ComparisonRule, CriterionCode } from '../domain/scoring.types';

const CRITERION_CODES = new Set<string>([
  'REVENUE',
  'EMPLOYEE_COUNT',
  'NAF_CODE',
  'REGION',
  'NET_INCOME',
]);

export function toScoringParameter(row: ScoringParameterRow): ScoringParameter {
  if (!CRITERION_CODES.has(row.criterion)) {
    throw new PersistenceError(`Critère stocké inconnu : ${row.criterion}.`);
  }
  if (!Number.isInteger(row.configVersion) || row.configVersion < 1) {
    throw new PersistenceError('La version de configuration est invalide.');
  }
  return {
    id: row.id,
    criterion: row.criterion as CriterionCode,
    weight: readWeight(row.weight),
    active: row.active,
    rule: toComparisonRule(row.operator, row.ruleConfig),
    configVersion: row.configVersion,
    updatedAt: row.updatedAt,
  };
}

export function toScoringParameterCreate(
  parameter: NewScoringParameter,
): Prisma.ScoringParameterUncheckedCreateInput {
  return {
    criterion: parameter.criterion,
    weight: toWeight(parameter.weight),
    operator: parameter.rule.type,
    ruleConfig: toRuleConfig(parameter.rule),
    active: parameter.active,
    configVersion: parameter.configVersion,
  };
}

export function toScoringParameterUpdate(
  parameter: ScoringParameter,
): Prisma.ScoringParameterUncheckedUpdateInput {
  return {
    weight: toWeight(parameter.weight),
    operator: parameter.rule.type,
    ruleConfig: toRuleConfig(parameter.rule),
    active: parameter.active,
    configVersion: parameter.configVersion,
  };
}

export function toRuleConfig(rule: ComparisonRule): Prisma.InputJsonObject {
  switch (rule.type) {
    case 'BETWEEN_INCLUSIVE':
      return { min: rule.min, max: rule.max };
    case 'STARTS_WITH_ANY':
      return { prefixes: [...rule.prefixes] };
    case 'EQUALS':
      return { expected: rule.expected };
    case 'GREATER_THAN':
      return { threshold: rule.threshold };
    default: {
      const unsupported: never = rule;
      throw new PersistenceError(`Règle non prise en charge : ${String(unsupported)}.`);
    }
  }
}

export function toComparisonRule(operator: string, config: Prisma.JsonValue): ComparisonRule {
  const record = asRecord(config);
  switch (operator) {
    case 'BETWEEN_INCLUSIVE':
      return {
        type: 'BETWEEN_INCLUSIVE',
        min: readString(record, 'min'),
        max: readString(record, 'max'),
      };
    case 'STARTS_WITH_ANY':
      return { type: 'STARTS_WITH_ANY', prefixes: readStringArray(record, 'prefixes') };
    case 'EQUALS':
      return { type: 'EQUALS', expected: readString(record, 'expected') };
    case 'GREATER_THAN':
      return { type: 'GREATER_THAN', threshold: readString(record, 'threshold') };
    default:
      throw new PersistenceError(`Opérateur de comparaison inconnu : ${operator}.`);
  }
}

function readWeight(value: Prisma.Decimal): string {
  let weight: string;
  try {
    weight = formatWeight(value.toString());
  } catch {
    throw new PersistenceError('Un poids stocké est illisible.');
  }
  if (weight.startsWith('-')) {
    throw new PersistenceError('Un poids stocké est négatif.');
  }
  return weight;
}

function toWeight(value: string): Prisma.Decimal {
  try {
    const weight = formatWeight(value);
    if (weight.startsWith('-')) {
      throw new Error('negative');
    }
    return new Prisma.Decimal(weight);
  } catch (error) {
    if (error instanceof PersistenceError) {
      throw error;
    }
    throw new PersistenceError('Le poids fourni est invalide.');
  }
}

function asRecord(config: Prisma.JsonValue): Prisma.JsonObject {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new PersistenceError('La configuration de comparaison est illisible.');
  }
  return config;
}

function readString(record: Prisma.JsonObject, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new PersistenceError(`La configuration de comparaison n'a pas de « ${key} » valide.`);
  }
  return value;
}

function readStringArray(record: Prisma.JsonObject, key: string): string[] {
  const value = record[key];
  if (!Array.isArray(value) || value.length === 0) {
    throw new PersistenceError(`La configuration de comparaison n'a pas de « ${key} » valide.`);
  }
  const prefixes: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || item.trim() === '') {
      throw new PersistenceError(`La configuration de comparaison n'a pas de « ${key} » valide.`);
    }
    prefixes.push(item);
  }
  return prefixes;
}
