import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { Target } from '../domain/target';
import { TargetRepository } from '../domain/target.repository';

export class GetTarget {
  constructor(private readonly targets: TargetRepository) {}

  async execute(actor: CurrentUser, targetId: string): Promise<Target> {
    const target = await this.targets.findByIdForEntity(targetId, actor.entityId);
    if (target === null) {
      throw new NotFoundError('Cible introuvable.');
    }
    return target;
  }
}
