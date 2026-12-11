import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { CalculationRecord } from '../domain/calculation';
import { CalculationRepository } from '../domain/calculation.repository';

export class ListTargetCalculations {
  constructor(private readonly calculations: CalculationRepository) {}

  async execute(actor: CurrentUser, targetId: string): Promise<CalculationRecord[]> {
    const calculations = await this.calculations.listForTarget(targetId, actor.entityId);
    if (calculations === null) {
      throw new NotFoundError('Cible introuvable.');
    }
    return calculations;
  }
}
