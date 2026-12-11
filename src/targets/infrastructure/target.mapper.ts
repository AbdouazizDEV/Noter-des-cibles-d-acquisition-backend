import { Prisma, Target as TargetRow } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { formatScore, formatWeight } from '../../scoring/domain/decimal-format';
import { DataOrigin, RetrievalStatus } from '../../scoring/domain/scoring.types';
import { FieldValue, NewTarget, Target } from '../domain/target';

export function toTarget(row: TargetRow): Target {
  const latestScore = readScore(row.latestScore);
  const latestCompleteness = readScore(row.latestCompleteness);
  if ((latestScore === null) !== (latestCompleteness === null) || (latestScore === null) !== (row.latestCalculatedAt === null)) {
    throw new PersistenceError('Le dernier score stocké est incomplet.');
  }

  return {
    id: row.id,
    siren: row.siren,
    name: row.name,
    entityId: row.entityId,
    revenue: readDecimalField(
      row.revenue,
      row.revenueOrigin,
      row.revenueObtainedAt,
      row.revenueRetrievalStatus,
      'chiffre d\'affaires',
    ),
    employeeCount: readIntegerField(
      row.employeeCount,
      row.employeeCountOrigin,
      row.employeeCountObtainedAt,
      row.employeeCountRetrievalStatus,
    ),
    nafCode: readTextField(
      row.nafCode,
      row.nafCodeOrigin,
      row.nafCodeObtainedAt,
      row.nafCodeRetrievalStatus,
      'code NAF',
    ),
    region: readTextField(
      row.region,
      row.regionOrigin,
      row.regionObtainedAt,
      row.regionRetrievalStatus,
      'région',
    ),
    netIncome: readDecimalField(
      row.netIncome,
      row.netIncomeOrigin,
      row.netIncomeObtainedAt,
      row.netIncomeRetrievalStatus,
      'résultat net',
    ),
    latestScore,
    latestCompleteness,
    latestCalculatedAt: row.latestCalculatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toTargetCreate(target: NewTarget): Prisma.TargetUncheckedCreateInput {
  return {
    siren: target.siren,
    name: target.name,
    entityId: target.entityId,
    ...toFieldColumns(target),
  };
}

export function toTargetUpdate(target: Target): Prisma.TargetUncheckedUpdateInput {
  return {
    siren: target.siren,
    name: target.name,
    entityId: target.entityId,
    ...toFieldColumns(target),
    latestScore: target.latestScore === null ? null : new Prisma.Decimal(formatScore(target.latestScore)),
    latestCompleteness:
      target.latestCompleteness === null ? null : new Prisma.Decimal(formatScore(target.latestCompleteness)),
    latestCalculatedAt: target.latestCalculatedAt,
  };
}

function toFieldColumns(target: Pick<Target, 'revenue' | 'employeeCount' | 'nafCode' | 'region' | 'netIncome'>): Pick<
  Prisma.TargetUncheckedCreateInput,
  | 'revenue'
  | 'revenueOrigin'
  | 'revenueObtainedAt'
  | 'revenueRetrievalStatus'
  | 'employeeCount'
  | 'employeeCountOrigin'
  | 'employeeCountObtainedAt'
  | 'employeeCountRetrievalStatus'
  | 'nafCode'
  | 'nafCodeOrigin'
  | 'nafCodeObtainedAt'
  | 'nafCodeRetrievalStatus'
  | 'region'
  | 'regionOrigin'
  | 'regionObtainedAt'
  | 'regionRetrievalStatus'
  | 'netIncome'
  | 'netIncomeOrigin'
  | 'netIncomeObtainedAt'
  | 'netIncomeRetrievalStatus'
> {
  const revenue = normalizeField(target.revenue, 'chiffre d\'affaires');
  const employeeCount = normalizeField(target.employeeCount, 'effectif');
  const nafCode = normalizeField(target.nafCode, 'code NAF');
  const region = normalizeField(target.region, 'région');
  const netIncome = normalizeField(target.netIncome, 'résultat net');

  return {
    revenue: toDecimal(revenue.value, 'chiffre d\'affaires'),
    revenueOrigin: revenue.origin,
    revenueObtainedAt: revenue.obtainedAt,
    revenueRetrievalStatus: revenue.retrievalStatus,
    employeeCount: toInteger(employeeCount.value),
    employeeCountOrigin: employeeCount.origin,
    employeeCountObtainedAt: employeeCount.obtainedAt,
    employeeCountRetrievalStatus: employeeCount.retrievalStatus,
    nafCode: nafCode.value,
    nafCodeOrigin: nafCode.origin,
    nafCodeObtainedAt: nafCode.obtainedAt,
    nafCodeRetrievalStatus: nafCode.retrievalStatus,
    region: region.value,
    regionOrigin: region.origin,
    regionObtainedAt: region.obtainedAt,
    regionRetrievalStatus: region.retrievalStatus,
    netIncome: toDecimal(netIncome.value, 'résultat net'),
    netIncomeOrigin: netIncome.origin,
    netIncomeObtainedAt: netIncome.obtainedAt,
    netIncomeRetrievalStatus: netIncome.retrievalStatus,
  };
}

function normalizeField(field: FieldValue, label: string): FieldValue {
  const value = field.value?.trim() ?? '';
  if (value !== '') {
    if (field.origin === null || field.obtainedAt === null) {
      throw new PersistenceError(`Le champ ${label} a une valeur sans origine ou sans date.`);
    }
    return {
      value,
      origin: field.origin,
      obtainedAt: field.obtainedAt,
      retrievalStatus: 'PRESENT',
    };
  }
  if (field.retrievalStatus === 'PRESENT') {
    throw new PersistenceError(`Le champ ${label} est marqué présent sans valeur.`);
  }
  return {
    value: null,
    origin: null,
    obtainedAt: null,
    retrievalStatus: field.retrievalStatus === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'MISSING',
  };
}

function readDecimalField(
  value: Prisma.Decimal | null,
  origin: DataOrigin | null,
  obtainedAt: Date | null,
  retrievalStatus: RetrievalStatus,
  label: string,
): FieldValue {
  return readField(value === null ? null : formatWeight(value.toString()), origin, obtainedAt, retrievalStatus, label);
}

function readIntegerField(
  value: number | null,
  origin: DataOrigin | null,
  obtainedAt: Date | null,
  retrievalStatus: RetrievalStatus,
): FieldValue {
  return readField(value === null ? null : String(value), origin, obtainedAt, retrievalStatus, 'effectif');
}

function readTextField(
  value: string | null,
  origin: DataOrigin | null,
  obtainedAt: Date | null,
  retrievalStatus: RetrievalStatus,
  label: string,
): FieldValue {
  const normalized = value?.trim() ?? '';
  return readField(normalized === '' ? null : normalized, origin, obtainedAt, retrievalStatus, label);
}

function readField(
  value: string | null,
  origin: DataOrigin | null,
  obtainedAt: Date | null,
  retrievalStatus: RetrievalStatus,
  label: string,
): FieldValue {
  if (value !== null) {
    if (origin === null || obtainedAt === null) {
      throw new PersistenceError(`La valeur stockée de ${label} n'a pas d'origine ou de date.`);
    }
    return { value, origin, obtainedAt, retrievalStatus: 'PRESENT' };
  }
  if (retrievalStatus === 'PRESENT') {
    throw new PersistenceError(`Le champ ${label} est marqué présent sans valeur.`);
  }
  return {
    value: null,
    origin: null,
    obtainedAt: null,
    retrievalStatus: retrievalStatus === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'MISSING',
  };
}

function readScore(value: Prisma.Decimal | null): string | null {
  if (value === null) {
    return null;
  }
  return formatScore(value.toString());
}

function toDecimal(value: string | null, label: string): Prisma.Decimal | null {
  if (value === null) {
    return null;
  }
  try {
    return new Prisma.Decimal(formatWeight(value));
  } catch {
    throw new PersistenceError(`La valeur de ${label} n'est pas un nombre.`);
  }
}

function toInteger(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  if (!/^-?\d+$/.test(value)) {
    throw new PersistenceError("L'effectif doit être un nombre entier.");
  }
  return Number(value);
}
