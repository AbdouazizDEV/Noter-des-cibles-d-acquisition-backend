import { Prisma } from '@prisma/client';
import { guardWrite } from '../../core/infrastructure/database/prisma-error';
import { PrismaService } from '../../core/infrastructure/database/prisma.service';
import { CalculationRecord, NewCalculation } from '../domain/calculation';
import { CalculationRepository } from '../domain/calculation.repository';
import { toCalculation, toCalculationCreate } from './calculation.mapper';

type CalculationDb = PrismaService | Prisma.TransactionClient;

export class PrismaCalculationRepository extends CalculationRepository {
  constructor(private readonly db: CalculationDb) {
    super();
  }

  async create(calculation: NewCalculation): Promise<CalculationRecord> {
    const row = await guardWrite(() =>
      this.db.calculation.create({ data: toCalculationCreate(calculation) }),
    );
    return toCalculation(row);
  }

  async findByIdForEntity(id: string, entityId: string): Promise<CalculationRecord | null> {
    const row = await this.db.calculation.findFirst({
      where: { id, target: { entityId } },
    });
    return row === null ? null : toCalculation(row);
  }

  async listForTarget(targetId: string, entityId: string): Promise<CalculationRecord[] | null> {
    const target = await this.db.target.findFirst({
      where: { id: targetId, entityId },
      select: { id: true },
    });
    if (target === null) {
      return null;
    }
    const rows = await this.db.calculation.findMany({
      where: { targetId },
      orderBy: [{ calculatedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toCalculation);
  }
}
