import { Prisma } from '@prisma/client';
import { guardWrite } from '../../core/infrastructure/database/prisma-error';
import { PrismaService } from '../../core/infrastructure/database/prisma.service';
import { Entity, NewEntity } from '../domain/entity';
import { EntityRepository } from '../domain/entity.repository';

type EntityDb = PrismaService | Prisma.TransactionClient;

export class PrismaEntityRepository extends EntityRepository {
  constructor(private readonly db: EntityDb) {
    super();
  }

  async list(): Promise<Entity[]> {
    const rows = await this.db.entity.findMany({ orderBy: { code: 'asc' } });
    return rows.map(toEntity);
  }

  async findByCode(code: string): Promise<Entity | null> {
    const row = await this.db.entity.findUnique({ where: { code } });
    return row === null ? null : toEntity(row);
  }

  async create(entity: NewEntity): Promise<Entity> {
    const row = await guardWrite(() =>
      this.db.entity.create({
        data: { code: entity.code, name: entity.name },
      }),
    );
    return toEntity(row);
  }
}

function toEntity(row: { id: string; code: string; name: string }): Entity {
  return { id: row.id, code: row.code, name: row.name };
}
