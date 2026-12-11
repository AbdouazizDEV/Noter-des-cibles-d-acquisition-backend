import { CalculationRepository } from '../../calculations/domain/calculation.repository';
import { EntityRepository } from '../../identity/domain/entity.repository';
import { UserRepository } from '../../identity/domain/user.repository';
import { ScoringParameterRepository } from '../../scoring/domain/scoring-parameter.repository';
import { TargetRepository } from '../../targets/domain/target.repository';

export interface RepositoryContext {
  entities: EntityRepository;
  users: UserRepository;
  targets: TargetRepository;
  scoringParameters: ScoringParameterRepository;
  calculations: CalculationRepository;
}

export abstract class UnitOfWork {
  abstract run<T>(work: (repositories: RepositoryContext) => Promise<T>): Promise<T>;
}
