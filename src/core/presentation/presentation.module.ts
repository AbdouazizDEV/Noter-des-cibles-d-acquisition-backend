import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CalculationsController } from '../../calculations/presentation/calculations.controller';
import { ApplicationModule } from '../application/application.module';
import { AuthController } from '../../identity/presentation/auth.controller';
import { RegistryController } from '../../registry/presentation/registry.controller';
import { ScoringParametersController } from '../../scoring/presentation/scoring-parameters.controller';
import { TargetsController } from '../../targets/presentation/targets.controller';
import { UserTokenGuard } from './user-token.guard';

@Module({
  imports: [ApplicationModule],
  controllers: [
    AuthController,
    TargetsController,
    RegistryController,
    ScoringParametersController,
    CalculationsController,
  ],
  providers: [{ provide: APP_GUARD, useClass: UserTokenGuard }],
})
export class PresentationModule {}
