import { InvalidInputError } from '../../core/domain/domain-error';
import { Page } from '../../core/domain/page';
import { CurrentUser } from '../../identity/domain/current-user';
import { Target } from '../domain/target';
import { ListTargetsQuery, TargetRepository } from '../domain/target.repository';

const MAX_PAGE_SIZE = 100;

export class ListTargets {
  constructor(private readonly targets: TargetRepository) {}

  async execute(actor: CurrentUser, query: Omit<ListTargetsQuery, 'entityId'>): Promise<Page<Target>> {
    if (!Number.isInteger(query.page) || query.page < 1 || !Number.isInteger(query.limit) || query.limit < 1 || query.limit > MAX_PAGE_SIZE) {
      throw new InvalidInputError('La pagination demandée est invalide.');
    }
    return this.targets.list({
      ...query,
      entityId: actor.entityId,
      search: query.search?.trim() || undefined,
    });
  }
}
