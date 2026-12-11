import { UnitOfWork } from '../../core/application/unit-of-work';
import { InvalidInputError, NotFoundError } from '../../core/domain/domain-error';
import { formatWeight } from '../domain/decimal-format';
import { ScoringParameter } from '../domain/scoring-parameter';
import { ComparisonRule } from '../domain/scoring.types';
import { assertValidWeights } from './assert-valid-weights';

export interface UpdateScoringParameterCommand {
  id: string;
  weight?: string;
  active?: boolean;
  rule?: ComparisonRule;
}

export class UpdateScoringParameter {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async execute(command: UpdateScoringParameterCommand): Promise<ScoringParameter> {
    if (command.weight === undefined && command.active === undefined && command.rule === undefined) {
      throw new InvalidInputError('Aucune modification de paramètre n’a été fournie.');
    }

    return this.unitOfWork.run(async (repositories) => {
      const current = await repositories.scoringParameters.list();
      const existing = current.find((parameter) => parameter.id === command.id);
      if (existing === undefined) {
        throw new NotFoundError('Paramètre de notation introuvable.');
      }

      const nextWeight = command.weight === undefined ? existing.weight : parseWeight(command.weight, existing.criterion);
      const nextActive = command.active ?? existing.active;
      const nextRule = command.rule ?? existing.rule;
      if (
        nextWeight === existing.weight &&
        nextActive === existing.active &&
        JSON.stringify(nextRule) === JSON.stringify(existing.rule)
      ) {
        return existing;
      }

      const nextVersion = Math.max(...current.map((parameter) => parameter.configVersion)) + 1;
      const nextParameters = current.map((parameter) =>
        parameter.id === existing.id
          ? { ...parameter, weight: nextWeight, active: nextActive, rule: nextRule, configVersion: nextVersion }
          : { ...parameter, configVersion: nextVersion },
      );
      assertValidWeights(nextParameters);
      const saved = await repositories.scoringParameters.saveAll(nextParameters);
      const updated = saved.find((parameter) => parameter.id === existing.id);
      if (updated === undefined) {
        throw new NotFoundError('Paramètre de notation introuvable.');
      }
      return updated;
    });
  }
}

function parseWeight(weight: string, criterion: string): string {
  try {
    return formatWeight(weight.trim());
  } catch {
    throw new InvalidInputError(`Le poids du critère ${criterion} est invalide.`);
  }
}
