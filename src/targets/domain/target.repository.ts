import { Page } from '../../core/domain/page';
import { LatestScoreUpdate, NewTarget, Target } from './target';

export type TargetSortField = 'score' | 'completeness' | 'name' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

export interface ListTargetsQuery {
  entityId: string;
  page: number;
  limit: number;
  sort: TargetSortField;
  direction: SortDirection;
  search?: string;
}

export abstract class TargetRepository {
  abstract list(query: ListTargetsQuery): Promise<Page<Target>>;
  abstract findByIdForEntity(id: string, entityId: string): Promise<Target | null>;
  /** Cabinet-wide lookup. SIREN is unique across entities. */
  abstract findBySiren(siren: string): Promise<Target | null>;
  abstract create(target: NewTarget): Promise<Target>;
  abstract update(target: Target): Promise<Target | null>;
  abstract updateLatestScore(
    targetId: string,
    entityId: string,
    latest: LatestScoreUpdate,
  ): Promise<boolean>;
}
