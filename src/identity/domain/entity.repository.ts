import { Entity, NewEntity } from './entity';

export abstract class EntityRepository {
  abstract list(): Promise<Entity[]>;
  abstract findByCode(code: string): Promise<Entity | null>;
  abstract create(entity: NewEntity): Promise<Entity>;
}
