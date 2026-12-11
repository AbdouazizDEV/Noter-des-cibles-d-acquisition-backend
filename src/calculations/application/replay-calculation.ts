import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { scoreTargets } from '../../scoring/domain/scoring-engine';
import { ScoreResult } from '../../scoring/domain/scoring.types';
import { CalculationRecord } from '../domain/calculation';
import { CalculationRepository } from '../domain/calculation.repository';
import { inputsFromSnapshot } from './score-snapshot';

export interface ReplayResult {
  calculation: CalculationRecord;
  replayed: ScoreResult;
}

export class ReplayCalculation {
  constructor(private readonly calculations: CalculationRepository) {}

  async execute(actor: CurrentUser, calculationId: string): Promise<ReplayResult> {
    const calculation = await this.calculations.findByIdForEntity(calculationId, actor.entityId);
    if (calculation === null) {
      throw new NotFoundError('Calcul introuvable.');
    }
    return {
      calculation,
      replayed: scoreTargets(inputsFromSnapshot(calculation.inputSnapshot), calculation.parametersSnapshot),
    };
  }
}
