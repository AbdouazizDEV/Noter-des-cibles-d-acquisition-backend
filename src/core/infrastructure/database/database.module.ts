import { Module } from '@nestjs/common';
import { CalculationRepository } from '../../../calculations/domain/calculation.repository';
import { PrismaCalculationRepository } from '../../../calculations/infrastructure/prisma-calculation.repository';
import { UnitOfWork } from '../../application/unit-of-work';
import { EntityRepository } from '../../../identity/domain/entity.repository';
import { UserRepository } from '../../../identity/domain/user.repository';
import { PrismaEntityRepository } from '../../../identity/infrastructure/prisma-entity.repository';
import { PrismaUserRepository } from '../../../identity/infrastructure/prisma-user.repository';
import { ScoringParameterRepository } from '../../../scoring/domain/scoring-parameter.repository';
import { PrismaScoringParameterRepository } from '../../../scoring/infrastructure/prisma-scoring-parameter.repository';
import { TargetRepository } from '../../../targets/domain/target.repository';
import { PrismaTargetRepository } from '../../../targets/infrastructure/prisma-target.repository';
import { PrismaService } from './prisma.service';
import { PrismaUnitOfWork } from './prisma-unit-of-work';

@Module({
  providers: [
    PrismaService,
    { provide: UnitOfWork, useClass: PrismaUnitOfWork },
    {
      provide: EntityRepository,
      useFactory: (prisma: PrismaService) => new PrismaEntityRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: UserRepository,
      useFactory: (prisma: PrismaService) => new PrismaUserRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: TargetRepository,
      useFactory: (prisma: PrismaService) => new PrismaTargetRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: ScoringParameterRepository,
      useFactory: (prisma: PrismaService) => new PrismaScoringParameterRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: CalculationRepository,
      useFactory: (prisma: PrismaService) => new PrismaCalculationRepository(prisma),
      inject: [PrismaService],
    },
  ],
  exports: [
    PrismaService,
    UnitOfWork,
    EntityRepository,
    UserRepository,
    TargetRepository,
    ScoringParameterRepository,
    CalculationRepository,
  ],
})
export class DatabaseModule {}
