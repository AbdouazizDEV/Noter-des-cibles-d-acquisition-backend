import { Injectable } from '@nestjs/common';
import { PrismaCalculationRepository } from '../../../calculations/infrastructure/prisma-calculation.repository';
import { PrismaEntityRepository } from '../../../identity/infrastructure/prisma-entity.repository';
import { PrismaUserRepository } from '../../../identity/infrastructure/prisma-user.repository';
import { PrismaScoringParameterRepository } from '../../../scoring/infrastructure/prisma-scoring-parameter.repository';
import { PrismaTargetRepository } from '../../../targets/infrastructure/prisma-target.repository';
import { RepositoryContext, UnitOfWork } from '../../application/unit-of-work';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaUnitOfWork extends UnitOfWork {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async run<T>(work: (repositories: RepositoryContext) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (transaction) => {
      const repositories: RepositoryContext = {
        entities: new PrismaEntityRepository(transaction),
        users: new PrismaUserRepository(transaction),
        targets: new PrismaTargetRepository(transaction),
        scoringParameters: new PrismaScoringParameterRepository(transaction),
        calculations: new PrismaCalculationRepository(transaction),
      };
      return work(repositories);
    });
  }
}
