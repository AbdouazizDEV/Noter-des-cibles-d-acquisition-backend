import Decimal from 'decimal.js';
import { formatScore, formatWeight } from './decimal-format';
import { ScoringError } from './scoring-error';
import {
  CriterionDefinition,
  CriterionInput,
  EvaluatedCriterion,
  MatchStatus,
  ScoreResult,
} from './scoring.types';

const NO_CALCULABLE_SCORE = "Aucun score calculable n'est disponible.";

export function scoreTargets(
  inputs: readonly CriterionInput[],
  parameters: readonly CriterionDefinition[],
): ScoreResult {
  assertUniqueCodes(parameters);
  assertWeights(parameters.filter((parameter) => parameter.active));
  const activeParameters = parameters.filter((parameter) => parameter.active);

  const inputsByCode = indexInputs(inputs);
  const evaluatedCriteria = activeParameters.map((parameter) =>
    evaluateCriterion(requireInput(inputsByCode, parameter), parameter),
  );

  const totalWeight = sum(activeParameters.map((parameter) => parameter.weight));
  const matchedWeight = sumWeights(evaluatedCriteria, (status) => status === 'MATCH');
  const knownWeight = sumWeights(
    evaluatedCriteria,
    (status) => status === 'MATCH' || status === 'NO_MATCH',
  );
  const unknownWeight = sumWeights(evaluatedCriteria, (status) => status === 'UNKNOWN');
  const unavailableWeight = sumWeights(
    evaluatedCriteria,
    (status) => status === 'UNAVAILABLE',
  );

  const calculable = knownWeight.gt(0) && totalWeight.gt(0);
  const completeness = totalWeight.gt(0)
    ? formatRatio(knownWeight, totalWeight)
    : formatScore(new Decimal(0));

  return {
    score: calculable ? formatRatio(matchedWeight, knownWeight) : null,
    completeness,
    totalWeight: formatWeight(totalWeight),
    knownWeight: formatWeight(knownWeight),
    unknownWeight: formatWeight(unknownWeight),
    unavailableWeight: formatWeight(unavailableWeight),
    matchedWeight: formatWeight(matchedWeight),
    calculable,
    reason: calculable ? null : NO_CALCULABLE_SCORE,
    evaluatedCriteria,
  };
}

function evaluateCriterion(
  input: CriterionInput,
  parameter: CriterionDefinition,
): EvaluatedCriterion {
  const value = normalizeValue(input.value);
  if (input.retrievalStatus === 'PRESENT' && value === null) {
    throw new ScoringError(
      `Le critère ${parameter.code} est marqué présent sans valeur.`,
    );
  }

  const status = resolveStatus(value, input.retrievalStatus, parameter);
  return {
    criterion: parameter.code,
    value,
    status,
    weight: formatWeight(new Decimal(parameter.weight)),
    origin: value === null ? null : input.origin,
    sourceDate: value === null ? null : input.sourceDate,
  };
}

function resolveStatus(
  value: string | null,
  retrievalStatus: CriterionInput['retrievalStatus'],
  parameter: CriterionDefinition,
): MatchStatus {
  if (value !== null) {
    return matches(value, parameter) ? 'MATCH' : 'NO_MATCH';
  }
  if (retrievalStatus === 'UNAVAILABLE') {
    return 'UNAVAILABLE';
  }
  return 'UNKNOWN';
}

function matches(value: string, parameter: CriterionDefinition): boolean {
  const rule = parameter.rule;
  switch (rule.type) {
    case 'BETWEEN_INCLUSIVE': {
      const numeric = parseNumeric(value, parameter.code);
      return numeric.gte(rule.min) && numeric.lte(rule.max);
    }
    case 'GREATER_THAN': {
      const numeric = parseNumeric(value, parameter.code);
      return numeric.gt(rule.threshold);
    }
    case 'STARTS_WITH_ANY': {
      const normalized = value.trim().toUpperCase();
      return rule.prefixes.some((prefix) =>
        normalized.startsWith(prefix.trim().toUpperCase()),
      );
    }
    case 'EQUALS':
      return value.trim() === rule.expected.trim();
    default: {
      const unsupported: never = rule;
      throw new ScoringError(`Règle de comparaison non prise en charge : ${String(unsupported)}`);
    }
  }
}

function requireInput(
  inputsByCode: ReadonlyMap<string, CriterionInput>,
  parameter: CriterionDefinition,
): CriterionInput {
  const input = inputsByCode.get(parameter.code);
  if (!input) {
    throw new ScoringError(`Aucune valeur fournie pour le critère ${parameter.code}.`);
  }
  return input;
}

function indexInputs(inputs: readonly CriterionInput[]): Map<string, CriterionInput> {
  const indexed = new Map<string, CriterionInput>();
  for (const input of inputs) {
    if (indexed.has(input.code)) {
      throw new ScoringError(`Le critère ${input.code} est fourni plusieurs fois.`);
    }
    indexed.set(input.code, input);
  }
  return indexed;
}

function assertUniqueCodes(parameters: readonly CriterionDefinition[]): void {
  const seen = new Set<string>();
  for (const parameter of parameters) {
    if (seen.has(parameter.code)) {
      throw new ScoringError(`Le critère ${parameter.code} est configuré plusieurs fois.`);
    }
    seen.add(parameter.code);
  }
}

function assertWeights(parameters: readonly CriterionDefinition[]): void {
  for (const parameter of parameters) {
    let weight: Decimal;
    try {
      weight = new Decimal(parameter.weight);
    } catch {
      throw new ScoringError(`Poids invalide pour le critère ${parameter.code}.`);
    }
    if (weight.isNegative()) {
      throw new ScoringError(`Le poids du critère ${parameter.code} doit être positif ou nul.`);
    }
  }
}

function parseNumeric(value: string, code: string): Decimal {
  try {
    const numeric = new Decimal(value.trim());
    if (!numeric.isFinite()) {
      throw new Error('not finite');
    }
    return numeric;
  } catch {
    throw new ScoringError(`La valeur du critère ${code} n'est pas un nombre.`);
  }
}

function normalizeValue(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function sumWeights(
  criteria: readonly EvaluatedCriterion[],
  include: (status: MatchStatus) => boolean,
): Decimal {
  return sum(
    criteria.filter((criterion) => include(criterion.status)).map((criterion) => criterion.weight),
  );
}

function sum(amounts: readonly string[]): Decimal {
  return amounts.reduce((total, amount) => total.plus(amount), new Decimal(0));
}

function formatRatio(numerator: Decimal, denominator: Decimal): string {
  return formatScore(numerator.div(denominator).times(100));
}
