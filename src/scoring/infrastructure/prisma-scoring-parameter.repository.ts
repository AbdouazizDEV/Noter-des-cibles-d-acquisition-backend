import { Prisma, PrismaClient } from '@prisma/client';
import { guardWrite } from '../../core/infrastructure/database/prisma-error';
import { PrismaService } from '../../core/infrastructure/database/prisma.service';
import { NewScoringParameter, ScoringParameter } from '../domain/scoring-parameter';
import { ScoringParameterRepository } from '../domain/scoring-parameter.repository';
import {
  toScoringParameter,
  toScoringParameterCreate,
  toScoringParameterUpdate,
} from './scoring-parameter.mapper';

type ScoringDb = PrismaService | Prisma.TransactionClient;

export class PrismaScoringParameterRepository extends ScoringParameterRepository {
  constructor(private readonly db: ScoringDb) {
    super();
  }

  async list(): Promise<ScoringParameter[]> {
    const rows = await this.db.scoringParameter.findMany({ orderBy: { criterion: 'asc' } });
    return rows.map(toScoringParameter);
  }

  async findById(id: string): Promise<ScoringParameter | null> {
    const row = await this.db.scoringParameter.findUnique({ where: { id } });
    return row === null ? null : toScoringParameter(row);
  }

  async create(parameter: NewScoringParameter): Promise<ScoringParameter> {
    const row = await guardWrite(() =>
      this.db.scoringParameter.create({ data: toScoringParameterCreate(parameter) }),
    );
    return toScoringParameter(row);
  }

  async update(parameter: ScoringParameter): Promise<ScoringParameter | null> {
    const result = await guardWrite(() =>
      this.db.scoringParameter.updateMany({
        where: { id: parameter.id },
        data: toScoringParameterUpdate(parameter),
      }),
    );
    if (result.count === 0) {
      return null;
    }
    return this.findById(parameter.id);
  }

  async saveAll(parameters: ScoringParameter[]): Promise<ScoringParameter[]> {
    if (this.db instanceof PrismaClient) {
      return this.db.$transaction((transaction) =>
        new PrismaScoringParameterRepository(transaction).writeAll(parameters),
      );
    }
    return this.writeAll(parameters);
  }

  private async writeAll(parameters: ScoringParameter[]): Promise<ScoringParameter[]> {
    const saved: ScoringParameter[] = [];
    for (const parameter of parameters) {
      const row = await guardWrite(() =>
        this.db.scoringParameter.update({
          where: { id: parameter.id },
          data: toScoringParameterUpdate(parameter),
        }),
      );
      saved.push(toScoringParameter(row));
    }
    return saved;
  }
}
