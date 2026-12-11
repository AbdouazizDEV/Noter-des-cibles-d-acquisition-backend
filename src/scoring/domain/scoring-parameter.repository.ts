import { NewScoringParameter, ScoringParameter } from './scoring-parameter';

export abstract class ScoringParameterRepository {
  abstract list(): Promise<ScoringParameter[]>;
  abstract findById(id: string): Promise<ScoringParameter | null>;
  abstract create(parameter: NewScoringParameter): Promise<ScoringParameter>;
  abstract update(parameter: ScoringParameter): Promise<ScoringParameter | null>;
  /** Writes every row. Atomic when called through UnitOfWork or on the root client. */
  abstract saveAll(parameters: ScoringParameter[]): Promise<ScoringParameter[]>;
}
