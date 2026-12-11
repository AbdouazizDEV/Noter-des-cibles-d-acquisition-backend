import { formatWeight } from '../../scoring/domain/decimal-format';

export interface RawTargetRow {
  line: number;
  siren: string;
  name: string;
  entity: string;
  revenue: string;
  employeeCount: string;
  nafCode: string;
  region: string;
  netIncome: string;
  columnCount: number;
}

export interface NormalizedTargetRow {
  line: number;
  siren: string;
  name: string;
  entityLabel: string;
  revenue: string | null;
  employeeCount: string | null;
  nafCode: string | null;
  region: string | null;
  netIncome: string | null;
}

export type RowValidation = { ok: true; value: NormalizedTargetRow } | { ok: false; reason: string };

const DECIMAL = /^-?\d+(\.\d+)?$/;
const INTEGER = /^\d+$/;

export function validateImportRow(row: RawTargetRow): RowValidation {
  if (row.columnCount !== 8) {
    return { ok: false, reason: 'La ligne ne contient pas les 8 colonnes attendues.' };
  }

  const siren = row.siren.trim();
  if (!/^\d{9}$/.test(siren)) {
    return { ok: false, reason: 'Le SIREN doit contenir exactement 9 chiffres.' };
  }

  const name = row.name.trim();
  if (name === '') {
    return { ok: false, reason: 'Le nom est obligatoire.' };
  }

  const entityLabel = row.entity.trim();
  if (entityLabel === '') {
    return { ok: false, reason: "L'entité est obligatoire." };
  }

  const revenue = readDecimal(row.revenue, "Le chiffre d'affaires n'est pas un nombre positif ou nul.", false);
  if (typeof revenue !== 'string' && revenue !== null) {
    return revenue;
  }
  const employeeCount = readInteger(row.employeeCount);
  if (typeof employeeCount !== 'string' && employeeCount !== null) {
    return employeeCount;
  }
  const netIncome = readDecimal(row.netIncome, "Le résultat net n'est pas un nombre.", true);
  if (typeof netIncome !== 'string' && netIncome !== null) {
    return netIncome;
  }

  return {
    ok: true,
    value: {
      line: row.line,
      siren,
      name,
      entityLabel,
      revenue,
      employeeCount,
      nafCode: emptyToNull(row.nafCode),
      region: emptyToNull(row.region),
      netIncome,
    },
  };
}

function readDecimal(
  raw: string,
  message: string,
  allowNegative: boolean,
): string | null | { ok: false; reason: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  if (!DECIMAL.test(trimmed) || (!allowNegative && trimmed.startsWith('-'))) {
    return { ok: false, reason: message };
  }
  return formatWeight(trimmed);
}

function readInteger(raw: string): string | null | { ok: false; reason: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  if (!INTEGER.test(trimmed) || !Number.isSafeInteger(Number(trimmed))) {
    return { ok: false, reason: "L'effectif n'est pas un nombre entier positif ou nul." };
  }
  return String(Number(trimmed));
}

function emptyToNull(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}
