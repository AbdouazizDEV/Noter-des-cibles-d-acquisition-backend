import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { InvalidInputError, NotFoundError } from '../../core/domain/domain-error';
import { Public } from '../../core/presentation/public.decorator';
import { CompanyRegistry } from '../domain/company-registry';
import { RegistryUnavailableError } from '../domain/registry-unavailable.error';
import { RegistryCompanyResponse } from './registry.response';
import { SimulationQuery } from './simulation.query';

@ApiTags('Registre')
@Controller('registre')
export class RegistryController {
  constructor(private readonly registry: CompanyRegistry) {}

  @Get(':siren')
  @Public()
  @ApiOkResponse({ type: RegistryCompanyResponse, description: "Effectif et résultat net d'une entreprise." })
  @ApiNotFoundResponse({ description: 'SIREN absent du registre fictif.' })
  @ApiServiceUnavailableResponse({
    description: 'Panne simulée avec ?fail=true. Le reste de l\'API continue de répondre.',
    schema: { example: { message: 'Le registre est indisponible.' } },
  })
  async find(@Param('siren') siren: string, @Query() query: SimulationQuery): Promise<RegistryCompanyResponse> {
    if (!/^\d{9}$/.test(siren)) {
      throw new InvalidInputError('Le SIREN doit contenir exactement 9 chiffres.');
    }
    if (query.fail === 'true') {
      throw new RegistryUnavailableError('Le registre est indisponible.');
    }

    const company = await this.registry.lookup(siren);
    if (company.employeeCount === null || company.netIncome === null) {
      throw new NotFoundError('Entreprise introuvable dans le registre.');
    }
    return {
      siren: company.siren,
      effectif: Number(company.employeeCount),
      resultat_net: Number(company.netIncome),
    };
  }
}
