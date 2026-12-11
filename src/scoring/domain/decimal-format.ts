import Decimal from 'decimal.js';

const SCALE = 2;

export function formatScore(value: Decimal | string): string {
  return asDecimal(value).toDecimalPlaces(SCALE, Decimal.ROUND_HALF_UP).toFixed(SCALE);
}

export function formatWeight(value: Decimal | string): string {
  return asDecimal(value).toDecimalPlaces(SCALE, Decimal.ROUND_HALF_UP).toString();
}

function asDecimal(value: Decimal | string): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}
