import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { ListTargetCalculations } from '../../calculations/application/list-target-calculations';
import { RecalculateTarget } from '../../calculations/application/recalculate-target';
import {
  CalculationResponse,
  toCalculationResponse,
} from '../../calculations/presentation/calculation.response';
import { ApiProtected } from '../../core/presentation/api-protected.decorator';
import { CurrentUserParam } from '../../core/presentation/current-user.decorator';
import { CurrentUser } from '../../identity/domain/current-user';
import { GetTarget } from '../application/get-target';
import { ListTargets } from '../application/list-targets';
import { ListTargetsQueryDto } from './list-targets.query';
import {
  TargetDetailResponse,
  TargetPageResponse,
  targetSummaryExample,
  toTargetDetail,
  toTargetSummary,
} from './target.response';

@ApiTags('Cibles')
@ApiProtected()
@Controller('targets')
export class TargetsController {
  constructor(
    private readonly listTargets: ListTargets,
    private readonly getTarget: GetTarget,
    private readonly recalculateTarget: RecalculateTarget,
    private readonly listTargetCalculations: ListTargetCalculations,
  ) {}

  @Get()
  @ApiOkResponse({
    type: TargetPageResponse,
    description: "Cibles de l'entité de l'utilisateur, avec le dernier score.",
    example: { items: [targetSummaryExample], total: 1, page: 1, limit: 20 },
  })
  @ApiBadRequestResponse({ description: 'Pagination ou tri invalide.' })
  async list(
    @CurrentUserParam() actor: CurrentUser,
    @Query() query: ListTargetsQueryDto,
  ): Promise<TargetPageResponse> {
    const page = await this.listTargets.execute(actor, {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      sort: query.sort ?? 'score',
      direction: query.direction ?? 'desc',
      search: query.search,
    });
    return {
      items: page.items.map(toTargetSummary),
      total: page.total,
      page: page.page,
      limit: page.limit,
    };
  }

  @Get(':id')
  @ApiOkResponse({ type: TargetDetailResponse, description: 'Cible et origine de chaque valeur.' })
  @ApiNotFoundResponse({ description: "Cible absente ou hors de l'entité de l'utilisateur." })
  async get(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TargetDetailResponse> {
    return toTargetDetail(await this.getTarget.execute(actor, id));
  }

  @Post(':id/recalculate')
  @ApiCreatedResponse({ type: CalculationResponse, description: 'Nouveau calcul enregistré avec ses instantanés.' })
  @ApiNotFoundResponse({ description: "Cible absente ou hors de l'entité de l'utilisateur." })
  async recalculate(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CalculationResponse> {
    return toCalculationResponse(await this.recalculateTarget.execute(actor, id));
  }

  @Get(':id/calculations')
  @ApiOkResponse({ type: [CalculationResponse], description: 'Historique des calculs, du plus récent au plus ancien.' })
  @ApiNotFoundResponse({ description: "Cible absente ou hors de l'entité de l'utilisateur." })
  async calculations(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CalculationResponse[]> {
    const calculations = await this.listTargetCalculations.execute(actor, id);
    return calculations.map(toCalculationResponse);
  }
}
