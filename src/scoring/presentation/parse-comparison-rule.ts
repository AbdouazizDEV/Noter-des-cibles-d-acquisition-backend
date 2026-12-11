import { InvalidInputError } from '../../core/domain/domain-error';
import { ComparisonRule } from '../domain/scoring.types';

export function parseComparisonRule(value: unknown): ComparisonRule {
  const record = asRecord(value);
  const type = record.type;
  if (type === 'BETWEEN_INCLUSIVE') {
    return { type, min: requiredString(record.min, 'min'), max: requiredString(record.max, 'max') };
  }
  if (type === 'STARTS_WITH_ANY') {
    return { type, prefixes: requiredStringArray(record.prefixes) };
  }
  if (type === 'EQUALS') {
    return { type, expected: requiredString(record.expected, 'expected') };
  }
  if (type === 'GREATER_THAN') {
    return { type, threshold: requiredString(record.threshold, 'threshold') };
  }
  throw new InvalidInputError('La règle de comparaison est illisible.');
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new InvalidInputError('La règle de comparaison est illisible.');
  }
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new InvalidInputError(`La règle de comparaison n'a pas de « ${field} » valide.`);
  }
  return value.trim();
}

function requiredStringArray(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.some((item) => typeof item !== 'string' || item.trim() === '')) {
    throw new InvalidInputError("La règle de comparaison n'a pas de préfixes valides.");
  }
  return value.map((item: string) => item.trim());
}
