import Decimal from 'decimal.js';
import { InvalidInputError } from '../../core/domain/domain-error';

export function assertValidWeights(
  parameters: readonly { criterion: string; weight: string; active: boolean }[],
): void {
  let activeSum = new Decimal(0);
  for (const parameter of parameters) {
    let weight: Decimal;
    try {
      weight = new Decimal(parameter.weight);
    } catch {
      throw new InvalidInputError(`Le poids du critère ${parameter.criterion} est invalide.`);
    }
    if (!weight.isFinite() || weight.isNegative()) {
      throw new InvalidInputError(
        `Le poids du critère ${parameter.criterion} doit être positif ou nul.`,
      );
    }
    if (parameter.active) {
      activeSum = activeSum.plus(weight);
    }
  }
  if (!activeSum.gt(0)) {
    throw new InvalidInputError('La somme des poids actifs doit être strictement positive.');
  }
}
