import { CRITERION_CODES, CriterionCode } from './scoring.types';

export function orderByCriterion<T extends { criterion: CriterionCode }>(items: readonly T[]): T[] {
  return [...items].sort(
    (left, right) => CRITERION_CODES.indexOf(left.criterion) - CRITERION_CODES.indexOf(right.criterion),
  );
}
