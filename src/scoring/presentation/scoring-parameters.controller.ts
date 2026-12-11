import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ApiProtected } from '../../core/presentation/api-protected.decorator';
import { ListScoringParameters } from '../application/list-scoring-parameters';
import { UpdateScoringParameter } from '../application/update-scoring-parameter';
import { parseComparisonRule } from './parse-comparison-rule';
import { ScoringParameterResponse, toScoringParameterResponse } from './scoring-parameter.response';
import { UpdateScoringParameterBody } from './update-scoring-parameter.body';

@ApiTags('Notation')
@ApiProtected()
@Controller('scoring-parameters')
export class ScoringParametersController {
  constructor(
    private readonly listScoringParameters: ListScoringParameters,
    private readonly updateScoringParameter: UpdateScoringParameter,
  ) {}

  @Get()
  @ApiOkResponse({
    type: [ScoringParameterResponse],
    description: 'Paramètres courants. Les anciens calculs conservent leurs propres instantanés.',
  })
  async list(): Promise<ScoringParameterResponse[]> {
    const parameters = await this.listScoringParameters.execute();
    return parameters.map(toScoringParameterResponse);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ScoringParameterResponse, description: 'Paramètre modifié. Aucune cible n’est recalculée.' })
  @ApiBadRequestResponse({ description: 'Poids invalide ou somme des poids actifs nulle.' })
  @ApiNotFoundResponse({ description: 'Paramètre introuvable.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateScoringParameterBody,
  ): Promise<ScoringParameterResponse> {
    const parameter = await this.updateScoringParameter.execute({
      id,
      weight: body.weight,
      active: body.active,
      rule: body.rule === undefined ? undefined : parseComparisonRule(body.rule),
    });
    return toScoringParameterResponse(parameter);
  }
}
