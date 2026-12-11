import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ApiProtected } from '../../core/presentation/api-protected.decorator';
import { CurrentUserParam } from '../../core/presentation/current-user.decorator';
import { CurrentUser } from '../../identity/domain/current-user';
import { GetCalculation } from '../application/get-calculation';
import { ReplayCalculation } from '../application/replay-calculation';
import {
  CalculationResponse,
  ReplayResponse,
  toCalculationResponse,
  toScoreResponse,
} from './calculation.response';

@ApiTags('Calculs')
@ApiProtected()
@Controller('calculations')
export class CalculationsController {
  constructor(
    private readonly getCalculation: GetCalculation,
    private readonly replayCalculation: ReplayCalculation,
  ) {}

  @Get(':id')
  @ApiOkResponse({ type: CalculationResponse, description: 'Calcul et instantanés utilisés.' })
  @ApiNotFoundResponse({ description: "Calcul absent ou hors de l'entité de l'utilisateur." })
  async get(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CalculationResponse> {
    return toCalculationResponse(await this.getCalculation.execute(actor, id));
  }

  @Post(':id/replay')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ReplayResponse,
    description: 'Recalcul à partir des instantanés, sans écrire de nouveau calcul et sans lire les paramètres courants.',
  })
  @ApiNotFoundResponse({ description: "Calcul absent ou hors de l'entité de l'utilisateur." })
  async replay(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReplayResponse> {
    const result = await this.replayCalculation.execute(actor, id);
    return {
      calculation: toCalculationResponse(result.calculation),
      replayed: toScoreResponse(result.replayed),
    };
  }
}
