import { UnitOfWork } from '../../core/application/unit-of-work';
import { NotFoundError } from '../../core/domain/domain-error';
import { CurrentUser } from '../../identity/domain/current-user';
import { CompanyRegistry } from '../../registry/domain/company-registry';
import { RegistryCompany } from '../../registry/domain/registry-company';
import { RegistryUnavailableError } from '../../registry/domain/registry-unavailable.error';
import { assertValidWeights } from '../../scoring/application/assert-valid-weights';
import { CalculationRecord } from '../../calculations/domain/calculation';
import { inputsFromTarget, scoreParameterSet, toNewCalculation } from '../../calculations/application/score-snapshot';
import { FieldValue, Target } from '../domain/target';

export type RegistryField = 'employeeCount' | 'netIncome';

export interface EnrichmentResult {
  target: Target;
  calculation: CalculationRecord | null;
  registryCalled: boolean;
  filled: RegistryField[];
  unavailable: RegistryField[];
}

export interface EnrichOptions {
  simulateOutage?: boolean;
}

export class EnrichTarget {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly registry: CompanyRegistry,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(actor: CurrentUser, targetId: string, options: EnrichOptions = {}): Promise<EnrichmentResult> {
    const current = await this.unitOfWork.run((repositories) =>
      repositories.targets.findByIdForEntity(targetId, actor.entityId),
    );
    if (current === null) {
      throw new NotFoundError('Cible introuvable.');
    }
    if (current.employeeCount.value !== null && current.netIncome.value !== null) {
      return { target: current, calculation: null, registryCalled: false, filled: [], unavailable: [] };
    }

    const consultation = await this.consult(current.siren, options.simulateOutage === true);
    return this.unitOfWork.run(async (repositories) => {
      const target = await repositories.targets.findByIdForEntity(targetId, actor.entityId);
      if (target === null) {
        throw new NotFoundError('Cible introuvable.');
      }

      const obtainedAt = this.now();
      const filled: RegistryField[] = [];
      const unavailable: RegistryField[] = [];
      let changed = false;
      const employeeCount = applyField(
        target.employeeCount,
        consultation,
        consultation.profile?.employeeCount ?? null,
        obtainedAt,
        'employeeCount',
        filled,
        unavailable,
      );
      const netIncome = applyField(
        target.netIncome,
        consultation,
        consultation.profile?.netIncome ?? null,
        obtainedAt,
        'netIncome',
        filled,
        unavailable,
      );
      changed = filled.length > 0 || unavailable.length > 0 || employeeCount.changed || netIncome.changed;

      if (!changed) {
        return { target, calculation: null, registryCalled: true, filled, unavailable };
      }

      const next: Target = { ...target, employeeCount: employeeCount.field, netIncome: netIncome.field };
      const parameters = await repositories.scoringParameters.list();
      assertValidWeights(parameters);
      const result = scoreParameterSet(inputsFromTarget(next), parameters);
      const calculation = await repositories.calculations.create(toNewCalculation(next, parameters, result));
      const saved = await repositories.targets.update({
        ...next,
        latestScore: calculation.score,
        latestCompleteness: calculation.completeness,
        latestCalculatedAt: calculation.calculatedAt,
        updatedAt: calculation.calculatedAt,
      });
      if (saved === null) {
        throw new NotFoundError('Cible introuvable.');
      }
      return { target: saved, calculation, registryCalled: true, filled, unavailable };
    });
  }

  private async consult(siren: string, simulateOutage: boolean): Promise<Consultation> {
    try {
      if (simulateOutage) {
        throw new RegistryUnavailableError('Le registre est indisponible.');
      }
      return { outage: false, profile: await this.registry.lookup(siren) };
    } catch (error) {
      if (error instanceof RegistryUnavailableError) {
        return { outage: true, profile: null };
      }
      throw error;
    }
  }
}

interface Consultation {
  outage: boolean;
  profile: RegistryCompany | null;
}

function applyField(
  current: FieldValue,
  consultation: Consultation,
  incoming: string | null,
  obtainedAt: Date,
  name: RegistryField,
  filled: RegistryField[],
  unavailable: RegistryField[],
): { field: FieldValue; changed: boolean } {
  if (current.value !== null) {
    return { field: current, changed: false };
  }
  if (consultation.outage) {
    unavailable.push(name);
    return {
      field: { value: null, origin: null, obtainedAt: null, retrievalStatus: 'UNAVAILABLE' },
      changed: true,
    };
  }
  if (incoming !== null) {
    filled.push(name);
    return {
      field: { value: incoming, origin: 'REGISTRY', obtainedAt, retrievalStatus: 'PRESENT' },
      changed: true,
    };
  }
  if (current.retrievalStatus === 'UNAVAILABLE') {
    return {
      field: { value: null, origin: null, obtainedAt: null, retrievalStatus: 'MISSING' },
      changed: true,
    };
  }
  return { field: current, changed: false };
}
