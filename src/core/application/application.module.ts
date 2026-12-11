import { Module } from '@nestjs/common';
import { GetCalculation } from '../../calculations/application/get-calculation';
import { ListTargetCalculations } from '../../calculations/application/list-target-calculations';
import { RecalculateTarget } from '../../calculations/application/recalculate-target';
import { ReplayCalculation } from '../../calculations/application/replay-calculation';
import { CalculationRepository } from '../../calculations/domain/calculation.repository';
import { AuthenticateUser } from '../../identity/application/authenticate-user';
import { UserRepository } from '../../identity/domain/user.repository';
import { ListScoringParameters } from '../../scoring/application/list-scoring-parameters';
import { UpdateScoringParameter } from '../../scoring/application/update-scoring-parameter';
import { ScoringParameterRepository } from '../../scoring/domain/scoring-parameter.repository';
import { CompanyRegistry } from '../../registry/domain/company-registry';
import { FakeCompanyRegistry } from '../../registry/infrastructure/fake-company-registry';
import { EnrichTarget } from '../../targets/application/enrich-target';
import { GetTarget } from '../../targets/application/get-target';
import { ImportTargets } from '../../targets/application/import-targets';
import { ListTargets } from '../../targets/application/list-targets';
import { TargetRepository } from '../../targets/domain/target.repository';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { UnitOfWork } from './unit-of-work';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: AuthenticateUser,
      useFactory: (users: UserRepository) => new AuthenticateUser(users),
      inject: [UserRepository],
    },
    {
      provide: ListTargets,
      useFactory: (targets: TargetRepository) => new ListTargets(targets),
      inject: [TargetRepository],
    },
    {
      provide: GetTarget,
      useFactory: (targets: TargetRepository) => new GetTarget(targets),
      inject: [TargetRepository],
    },
    {
      provide: ImportTargets,
      useFactory: (unitOfWork: UnitOfWork) => new ImportTargets(unitOfWork),
      inject: [UnitOfWork],
    },
    {
      provide: CompanyRegistry,
      useClass: FakeCompanyRegistry,
    },
    {
      provide: EnrichTarget,
      useFactory: (unitOfWork: UnitOfWork, registry: CompanyRegistry) => new EnrichTarget(unitOfWork, registry),
      inject: [UnitOfWork, CompanyRegistry],
    },
    {
      provide: ListScoringParameters,
      useFactory: (parameters: ScoringParameterRepository) => new ListScoringParameters(parameters),
      inject: [ScoringParameterRepository],
    },
    {
      provide: UpdateScoringParameter,
      useFactory: (unitOfWork: UnitOfWork) => new UpdateScoringParameter(unitOfWork),
      inject: [UnitOfWork],
    },
    {
      provide: RecalculateTarget,
      useFactory: (unitOfWork: UnitOfWork) => new RecalculateTarget(unitOfWork),
      inject: [UnitOfWork],
    },
    {
      provide: ListTargetCalculations,
      useFactory: (calculations: CalculationRepository) => new ListTargetCalculations(calculations),
      inject: [CalculationRepository],
    },
    {
      provide: GetCalculation,
      useFactory: (calculations: CalculationRepository) => new GetCalculation(calculations),
      inject: [CalculationRepository],
    },
    {
      provide: ReplayCalculation,
      useFactory: (calculations: CalculationRepository) => new ReplayCalculation(calculations),
      inject: [CalculationRepository],
    },
  ],
  exports: [
    AuthenticateUser,
    ListTargets,
    GetTarget,
    ImportTargets,
    EnrichTarget,
    CompanyRegistry,
    ListScoringParameters,
    UpdateScoringParameter,
    RecalculateTarget,
    ListTargetCalculations,
    GetCalculation,
    ReplayCalculation,
  ],
})
export class ApplicationModule {}
