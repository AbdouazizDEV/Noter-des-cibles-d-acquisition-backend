import { orderByCriterion } from '../domain/order-criteria';
import { ScoringParameter } from '../domain/scoring-parameter';
import { ScoringParameterRepository } from '../domain/scoring-parameter.repository';

export class ListScoringParameters {
  constructor(private readonly parameters: ScoringParameterRepository) {}

  async execute(): Promise<ScoringParameter[]> {
    return orderByCriterion(await this.parameters.list());
  }
}
