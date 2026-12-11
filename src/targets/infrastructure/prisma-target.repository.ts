import { Prisma } from '@prisma/client';
import { PersistenceError } from '../../core/domain/persistence-error';
import { Page } from '../../core/domain/page';
import { guardWrite } from '../../core/infrastructure/database/prisma-error';
import { PrismaService } from '../../core/infrastructure/database/prisma.service';
import { formatScore } from '../../scoring/domain/decimal-format';
import { LatestScoreUpdate, NewTarget, Target } from '../domain/target';
import { ListTargetsQuery, TargetRepository } from '../domain/target.repository';
import { toTarget, toTargetCreate, toTargetUpdate } from './target.mapper';

type TargetDb = PrismaService | Prisma.TransactionClient;

export class PrismaTargetRepository extends TargetRepository {
  constructor(private readonly db: TargetDb) {
    super();
  }

  async list(query: ListTargetsQuery): Promise<Page<Target>> {
    if (!Number.isInteger(query.page) || query.page < 1 || !Number.isInteger(query.limit) || query.limit < 1) {
      throw new PersistenceError('La pagination demandée est invalide.');
    }

    const search = query.search?.trim();
    const where: Prisma.TargetWhereInput = {
      entityId: query.entityId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { siren: { contains: search } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.db.target.findMany({
        where,
        orderBy: orderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.target.count({ where }),
    ]);

    return {
      items: rows.map(toTarget),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findByIdForEntity(id: string, entityId: string): Promise<Target | null> {
    const row = await this.db.target.findFirst({ where: { id, entityId } });
    return row === null ? null : toTarget(row);
  }

  async findBySiren(siren: string): Promise<Target | null> {
    const row = await this.db.target.findUnique({ where: { siren } });
    return row === null ? null : toTarget(row);
  }

  async create(target: NewTarget): Promise<Target> {
    const row = await guardWrite(() =>
      this.db.target.create({ data: toTargetCreate(target) }),
    );
    return toTarget(row);
  }

  async update(target: Target): Promise<Target | null> {
    const result = await guardWrite(() =>
      this.db.target.updateMany({
        where: { id: target.id, entityId: target.entityId },
        data: toTargetUpdate(target),
      }),
    );
    if (result.count === 0) {
      return null;
    }
    return this.findByIdForEntity(target.id, target.entityId);
  }

  async updateLatestScore(targetId: string, entityId: string, latest: LatestScoreUpdate): Promise<boolean> {
    const result = await this.db.target.updateMany({
      where: { id: targetId, entityId },
      data: {
        latestScore: latest.score === null ? null : new Prisma.Decimal(formatScore(latest.score)),
        latestCompleteness: new Prisma.Decimal(formatScore(latest.completeness)),
        latestCalculatedAt: latest.calculatedAt,
      },
    });
    return result.count === 1;
  }
}

function orderBy(query: ListTargetsQuery): Prisma.TargetOrderByWithRelationInput[] {
  const nullsLast = { sort: query.direction, nulls: 'last' as const };
  switch (query.sort) {
    case 'score':
      return [{ latestScore: nullsLast }, { name: 'asc' }];
    case 'completeness':
      return [{ latestCompleteness: nullsLast }, { name: 'asc' }];
    case 'name':
      return [{ name: query.direction }, { siren: 'asc' }];
    case 'createdAt':
      return [{ createdAt: query.direction }, { name: 'asc' }];
    default: {
      const unsupported: never = query.sort;
      throw new PersistenceError(`Tri non pris en charge : ${String(unsupported)}.`);
    }
  }
}
