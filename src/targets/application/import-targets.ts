import { inputsFromTarget, scoreParameterSet, toNewCalculation } from '../../calculations/application/score-snapshot';
import { RepositoryContext, UnitOfWork } from '../../core/application/unit-of-work';
import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { Entity } from '../../identity/domain/entity';
import { assertValidWeights } from '../../scoring/application/assert-valid-weights';
import { ScoringParameter } from '../../scoring/domain/scoring-parameter';
import { FieldValue, NewTarget } from '../domain/target';
import { NormalizedTargetRow, RawTargetRow, validateImportRow } from '../domain/import-row';

export interface ImportedTarget {
  line: number;
  siren: string;
  name: string;
  targetId: string;
  score: string | null;
  completeness: string;
}

export interface RejectedTargetRow {
  line: number;
  siren: string;
  reason: string;
}

export interface ImportResult {
  imported: ImportedTarget[];
  rejected: RejectedTargetRow[];
}

export class ImportTargets {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(actor: CurrentUser, rows: readonly RawTargetRow[]): Promise<ImportResult> {
    const rejected: RejectedTargetRow[] = [];
    const candidates: NormalizedTargetRow[] = [];
    for (const row of rows) {
      const validation = validateImportRow(row);
      if (!validation.ok) {
        rejected.push({ line: row.line, siren: row.siren.trim(), reason: validation.reason });
        continue;
      }
      candidates.push(validation.value);
    }

    if (candidates.length === 0) {
      return { imported: [], rejected: byLine(rejected) };
    }

    const obtainedAt = this.now();
    return this.unitOfWork.run(async (repositories) => {
      const entities = await repositories.entities.list();
      const accepted: NormalizedTargetRow[] = [];
      const seen = new Set<string>();

      for (const row of candidates) {
        const entity = findEntity(entities, row.entityLabel);
        if (entity === null) {
          rejected.push({ line: row.line, siren: row.siren, reason: "L'entité indiquée est inconnue." });
          continue;
        }
        if (entity.id !== actor.entityId) {
          rejected.push({
            line: row.line,
            siren: row.siren,
            reason: "Cette ligne n'appartient pas à votre entité.",
          });
          continue;
        }
        if (seen.has(row.siren)) {
          rejected.push({ line: row.line, siren: row.siren, reason: 'Ce SIREN est déjà présent dans le fichier.' });
          continue;
        }
        const existing = await repositories.targets.findBySiren(row.siren);
        if (existing !== null) {
          rejected.push({
            line: row.line,
            siren: row.siren,
            reason: "Ce SIREN existe déjà. La cible n'a pas été modifiée.",
          });
          continue;
        }
        seen.add(row.siren);
        accepted.push(row);
      }

      if (accepted.length === 0) {
        return { imported: [], rejected: byLine(rejected) };
      }

      const parameters = await repositories.scoringParameters.list();
      assertValidWeights(parameters);
      const imported: ImportedTarget[] = [];
      for (const row of accepted) {
        imported.push(await persistRow(repositories, row, actor.entityId, obtainedAt, parameters));
      }
      return { imported, rejected: byLine(rejected) };
    });
  }
}

async function persistRow(
  repositories: RepositoryContext,
  row: NormalizedTargetRow,
  entityId: string,
  obtainedAt: Date,
  parameters: readonly ScoringParameter[],
): Promise<ImportedTarget> {
  const draft: NewTarget = {
    siren: row.siren,
    name: row.name,
    entityId,
    revenue: csvField(row.revenue, obtainedAt),
    employeeCount: csvField(row.employeeCount, obtainedAt),
    nafCode: csvField(row.nafCode, obtainedAt),
    region: csvField(row.region, obtainedAt),
    netIncome: csvField(row.netIncome, obtainedAt),
  };
  const created = await repositories.targets.create(draft);
  const result = scoreParameterSet(inputsFromTarget(created), parameters);
  const calculation = await repositories.calculations.create(toNewCalculation(created, parameters, result));
  const scored = await repositories.targets.updateLatestScore(created.id, entityId, {
    score: calculation.score,
    completeness: calculation.completeness,
    calculatedAt: calculation.calculatedAt,
  });
  if (!scored) {
    throw new NotFoundError('Cible introuvable.');
  }
  return {
    line: row.line,
    siren: created.siren,
    name: created.name,
    targetId: created.id,
    score: calculation.score,
    completeness: calculation.completeness,
  };
}

function csvField(value: string | null, obtainedAt: Date): FieldValue {
  if (value === null) {
    return { value: null, origin: null, obtainedAt: null, retrievalStatus: 'MISSING' };
  }
  return { value, origin: 'CSV', obtainedAt, retrievalStatus: 'PRESENT' };
}

function findEntity(entities: readonly Entity[], label: string): Entity | null {
  const normalized = label.toLocaleLowerCase('fr-FR');
  return (
    entities.find(
      (entity) =>
        entity.name.toLocaleLowerCase('fr-FR') === normalized ||
        entity.code.toLocaleLowerCase('fr-FR') === normalized,
    ) ?? null
  );
}

function byLine(rows: RejectedTargetRow[]): RejectedTargetRow[] {
  return [...rows].sort((left, right) => left.line - right.line);
}
