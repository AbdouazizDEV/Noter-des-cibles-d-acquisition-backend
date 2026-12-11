import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { CalculationRecord } from '../domain/calculation';
import { CalculationRepository } from '../domain/calculation.repository';

export class GetCalculation {
  constructor(private readonly calculations: CalculationRepository) {}

  async execute(actor: CurrentUser, calculationId: string): Promise<CalculationRecord> {
    const calculation = await this.calculations.findByIdForEntity(calculationId, actor.entityId);
    if (calculation === null) {
      throw new NotFoundError('Calcul introuvable.');
    }
    return calculation;
  }
}
