import { UnitOfWork } from '../../core/application/unit-of-work';
import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { assertValidWeights } from '../../scoring/application/assert-valid-weights';
import { CalculationRecord } from '../domain/calculation';
import { inputsFromTarget, scoreParameterSet, toNewCalculation } from './score-snapshot';

export class RecalculateTarget {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async execute(actor: CurrentUser, targetId: string): Promise<CalculationRecord> {
    return this.unitOfWork.run(async (repositories) => {
      const target = await repositories.targets.findByIdForEntity(targetId, actor.entityId);
      if (target === null) {
        throw new NotFoundError('Cible introuvable.');
      }
      const parameters = await repositories.scoringParameters.list();
      assertValidWeights(parameters);
      const result = scoreParameterSet(inputsFromTarget(target), parameters);
      const calculation = await repositories.calculations.create(
        toNewCalculation(target, parameters, result),
      );
      const updated = await repositories.targets.updateLatestScore(target.id, actor.entityId, {
        score: calculation.score,
        completeness: calculation.completeness,
        calculatedAt: calculation.calculatedAt,
      });
      if (!updated) {
        throw new NotFoundError('Cible introuvable.');
      }
      return calculation;
    });
  }
}
