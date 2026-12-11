import { parse } from 'csv-parse/sync';
import { InvalidInputError } from '../../core/domain/domain-error';
import { RawTargetRow } from '../domain/import-row';

const EXPECTED_HEADER = [
  'siren',
  'nom',
  'entite',
  'chiffre_affaires',
  'effectif',
  'naf',
  'region',
  'resultat_net',
] as const;

interface ParsedLine {
  record: string[];
  info: { lines: number };
}

export function parseTargetCsv(content: string): RawTargetRow[] {
  if (content.trim() === '') {
    throw new InvalidInputError('Le fichier CSV est vide.');
  }

  let parsed: ParsedLine[];
  try {
    parsed = parse(content, {
      bom: true,
      trim: true,
      relax_column_count: true,
      skip_empty_lines: true,
      info: true,
    }) as unknown as ParsedLine[];
  } catch {
    throw new InvalidInputError('Le fichier CSV est illisible.');
  }

  if (parsed.length === 0) {
    throw new InvalidInputError('Le fichier CSV est vide.');
  }

  const header = parsed[0].record;
  const headerMatches =
    header.length === EXPECTED_HEADER.length &&
    header.every((cell, index) => cell === EXPECTED_HEADER[index]);
  if (!headerMatches) {
    throw new InvalidInputError(
      'Les en-têtes attendus sont : siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net.',
    );
  }

  const data = parsed.slice(1);
  if (data.length === 0) {
    throw new InvalidInputError('Le fichier ne contient aucune cible.');
  }

  return data.map(({ record, info }) => ({
    line: info.lines,
    siren: record[0] ?? '',
    name: record[1] ?? '',
    entity: record[2] ?? '',
    revenue: record[3] ?? '',
    employeeCount: record[4] ?? '',
    nafCode: record[5] ?? '',
    region: record[6] ?? '',
    netIncome: record[7] ?? '',
    columnCount: record.length,
  }));
}
