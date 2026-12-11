import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ListTargetCalculations } from '../../calculations/application/list-target-calculations';
import { RecalculateTarget } from '../../calculations/application/recalculate-target';
import {
  CalculationResponse,
  toCalculationResponse,
} from '../../calculations/presentation/calculation.response';
import { InvalidInputError } from '../../core/domain/domain-error';
import { ApiProtected } from '../../core/presentation/api-protected.decorator';
import { CurrentUserParam } from '../../core/presentation/current-user.decorator';
import { CurrentUser } from '../../identity/domain/current-user';
import { SimulationQuery } from '../../registry/presentation/simulation.query';
import { EnrichTarget } from '../application/enrich-target';
import { GetTarget } from '../application/get-target';
import { ImportTargets } from '../application/import-targets';
import { ListTargets } from '../application/list-targets';
import { parseTargetCsv } from '../infrastructure/parse-target-csv';
import { EnrichResponse } from './enrich.response';
import { ImportResponse } from './import.response';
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
    private readonly importTargets: ImportTargets,
    private readonly enrichTarget: EnrichTarget,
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

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1_048_576 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary', description: 'CSV séparé par des virgules.' } },
    },
  })
  @ApiOkResponse({
    type: ImportResponse,
    description: 'Lignes importées et lignes rejetées. Un SIREN déjà connu n\'est pas écrasé.',
  })
  @ApiBadRequestResponse({ description: 'Fichier absent, en-têtes invalides, ou paramètres de notation inutilisables.' })
  async import(
    @CurrentUserParam() actor: CurrentUser,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<ImportResponse> {
    if (file?.buffer === undefined) {
      throw new InvalidInputError('Le fichier CSV est obligatoire.');
    }
    return this.importTargets.execute(actor, parseTargetCsv(file.buffer.toString('utf8')));
  }

  @Post(':id/enrich')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: EnrichResponse,
    description:
      "Complète uniquement l'effectif et le résultat net vides. Une panne enregistre ces champs comme indisponibles et crée un calcul.",
  })
  @ApiNotFoundResponse({ description: "Cible absente ou hors de l'entité de l'utilisateur." })
  async enrich(
    @CurrentUserParam() actor: CurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SimulationQuery,
  ): Promise<EnrichResponse> {
    const result = await this.enrichTarget.execute(actor, id, { simulateOutage: query.fail === 'true' });
    return {
      registryCalled: result.registryCalled,
      filled: result.filled,
      unavailable: result.unavailable,
      target: toTargetDetail(result.target),
      calculation: result.calculation === null ? null : toCalculationResponse(result.calculation),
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
