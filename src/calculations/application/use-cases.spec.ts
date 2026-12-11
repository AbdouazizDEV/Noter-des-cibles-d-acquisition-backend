import { RepositoryContext, UnitOfWork } from '../../core/application/unit-of-work';
import { InvalidInputError, NotFoundError } from '../../core/domain/domain-error';
import { Page } from '../../core/domain/page';
import { CurrentUser } from '../../identity/domain/current-user';
import { UpdateScoringParameter } from '../../scoring/application/update-scoring-parameter';
import { INITIAL_SCORING_PARAMETERS } from '../../scoring/domain/initial-scoring-parameters';
import { NewScoringParameter, ScoringParameter } from '../../scoring/domain/scoring-parameter';
import { ScoringParameterRepository } from '../../scoring/domain/scoring-parameter.repository';
import { CriterionCode } from '../../scoring/domain/scoring.types';
import { GetTarget } from '../../targets/application/get-target';
import { ListTargets } from '../../targets/application/list-targets';
import { FieldValue, NewTarget, Target } from '../../targets/domain/target';
import { ListTargetsQuery, TargetRepository } from '../../targets/domain/target.repository';
import { CalculationRecord, NewCalculation } from '../domain/calculation';
import { CalculationRepository } from '../domain/calculation.repository';
import { GetCalculation } from './get-calculation';
import { ListTargetCalculations } from './list-target-calculations';
import { RecalculateTarget } from './recalculate-target';
import { ReplayCalculation } from './replay-calculation';

const OBTAINED_AT = new Date('2026-01-15T00:00:00.000Z');

const horus: CurrentUser = {
  id: 'user-horus',
  displayName: 'Analyste Horus',
  entityId: 'entity-horus',
  entityCode: 'HORUS',
  entityName: 'Horus',
};

const strong: CurrentUser = {
  id: 'user-strong',
  displayName: 'Analyste Strong',
  entityId: 'entity-strong',
  entityCode: 'STRONG',
  entityName: 'Strong',
};

describe('cas d’utilisation de notation', () => {
  it('enregistre un calcul immuable et rejoue l’ancien score après un changement de poids', async () => {
    const world = createWorld();
    const first = await world.recalculate.execute(strong, 'target-beta');

    expect(first.score).toBe('58.33');
    expect(first.completeness).toBe('60.00');
    expect(first.parametersVersion).toBe(1);
    expect(first.inputSnapshot.revenue.value).toBeNull();
    expect(first.parametersSnapshot.find((parameter) => parameter.code === 'EMPLOYEE_COUNT')?.weight).toBe('20');
    expect(world.targets.find((target) => target.id === 'target-beta')?.latestScore).toBe('58.33');

    const updated = await world.updateParameter.execute({ id: parameterId('EMPLOYEE_COUNT'), weight: '40' });
    expect(updated.weight).toBe('40');
    expect(updated.configVersion).toBe(2);
    expect(world.parameters.every((parameter) => parameter.configVersion === 2)).toBe(true);
    expect(world.calculations).toHaveLength(1);

    const replay = await world.replay.execute(strong, first.id);
    expect(replay.replayed.score).toBe('58.33');
    expect(replay.replayed.completeness).toBe('60.00');
    expect(world.calculations).toHaveLength(1);

    const second = await world.recalculate.execute(strong, 'target-beta');
    expect(second.score).toBe('68.75');
    expect(second.parametersVersion).toBe(2);
    expect(world.calculations).toHaveLength(2);
    expect(world.calculations[0].score).toBe('58.33');
    expect((await world.getCalculation.execute(strong, first.id)).parametersSnapshot).toEqual(
      first.parametersSnapshot,
    );
  });

  it('refuse un poids qui annule la somme des poids actifs et ne modifie rien', async () => {
    const world = createWorld();
    for (const parameter of [...world.parameters]) {
      if (parameter.criterion === 'REVENUE') {
        continue;
      }
      await world.updateParameter.execute({ id: parameter.id, active: false });
    }

    await expect(
      world.updateParameter.execute({ id: parameterId('REVENUE'), weight: '0' }),
    ).rejects.toBeInstanceOf(InvalidInputError);
    expect(world.parameters.find((parameter) => parameter.criterion === 'REVENUE')?.weight).toBe('30');
    expect(world.calculations).toHaveLength(0);
  });

  it('refuse à Horus la cible de Strong et laisse Strong la consulter', async () => {
    const world = createWorld();
    await expect(world.getTarget.execute(horus, 'target-beta')).rejects.toBeInstanceOf(NotFoundError);
    await expect(world.listCalculations.execute(horus, 'target-beta')).rejects.toBeInstanceOf(NotFoundError);

    const visible = await world.getTarget.execute(strong, 'target-beta');
    expect(visible.name).toBe('Beta Conseil');

    const page = await world.listTargets.execute(horus, {
      page: 1,
      limit: 20,
      sort: 'score',
      direction: 'desc',
    });
    expect(page.items.map((target) => target.id)).toEqual(['target-alpha']);
  });

  it('refuse un poids négatif', async () => {
    const world = createWorld();
    await expect(
      world.updateParameter.execute({ id: parameterId('REGION'), weight: '-1' }),
    ).rejects.toBeInstanceOf(InvalidInputError);
  });
});

function parameterId(criterion: CriterionCode): string {
  return `parameter-${criterion}`;
}

function createWorld(): {
  parameters: ScoringParameter[];
  targets: Target[];
  calculations: CalculationRecord[];
  recalculate: RecalculateTarget;
  updateParameter: UpdateScoringParameter;
  replay: ReplayCalculation;
  getTarget: GetTarget;
  getCalculation: GetCalculation;
  listCalculations: ListTargetCalculations;
  listTargets: ListTargets;
} {
  const parameters: ScoringParameter[] = INITIAL_SCORING_PARAMETERS.map((parameter) => ({
    id: parameterId(parameter.code),
    criterion: parameter.code,
    weight: parameter.weight,
    active: parameter.active,
    rule: parameter.rule,
    configVersion: 1,
    updatedAt: OBTAINED_AT,
  }));
  const targets: Target[] = [alphaTarget(), betaTarget()];
  const calculations: CalculationRecord[] = [];

  const targetRepository = new MemoryTargetRepository(targets);
  const parameterRepository = new MemoryParameterRepository(parameters);
  const calculationRepository = new MemoryCalculationRepository(calculations, targets);
  const unitOfWork = new MemoryUnitOfWork(targetRepository, parameterRepository, calculationRepository);

  return {
    parameters,
    targets,
    calculations,
    recalculate: new RecalculateTarget(unitOfWork),
    updateParameter: new UpdateScoringParameter(unitOfWork),
    replay: new ReplayCalculation(calculationRepository),
    getTarget: new GetTarget(targetRepository),
    getCalculation: new GetCalculation(calculationRepository),
    listCalculations: new ListTargetCalculations(calculationRepository),
    listTargets: new ListTargets(targetRepository),
  };
}

class MemoryUnitOfWork extends UnitOfWork {
  constructor(
    private readonly targets: TargetRepository,
    private readonly scoringParameters: ScoringParameterRepository,
    private readonly calculations: CalculationRepository,
  ) {
    super();
  }

  async run<T>(work: (repositories: RepositoryContext) => Promise<T>): Promise<T> {
    const repositories = {
      targets: this.targets,
      scoringParameters: this.scoringParameters,
      calculations: this.calculations,
    } as RepositoryContext;
    return work(repositories);
  }
}

class MemoryTargetRepository extends TargetRepository {
  constructor(private readonly targets: Target[]) {
    super();
  }

  async list(query: ListTargetsQuery): Promise<Page<Target>> {
    const items = this.targets.filter((target) => target.entityId === query.entityId);
    return { items, total: items.length, page: query.page, limit: query.limit };
  }

  async findByIdForEntity(id: string, entityId: string): Promise<Target | null> {
    return this.targets.find((target) => target.id === id && target.entityId === entityId) ?? null;
  }

  async findBySiren(): Promise<Target | null> {
    return null;
  }

  async create(_target: NewTarget): Promise<Target> {
    throw new Error('Création non utilisée dans ce test.');
  }

  async update(): Promise<Target | null> {
    return null;
  }

  async updateLatestScore(
    targetId: string,
    entityId: string,
    latest: { score: string | null; completeness: string; calculatedAt: Date },
  ): Promise<boolean> {
    const target = this.targets.find((item) => item.id === targetId && item.entityId === entityId);
    if (target === undefined) {
      return false;
    }
    target.latestScore = latest.score;
    target.latestCompleteness = latest.completeness;
    target.latestCalculatedAt = latest.calculatedAt;
    return true;
  }
}

class MemoryParameterRepository extends ScoringParameterRepository {
  constructor(private readonly parameters: ScoringParameter[]) {
    super();
  }

  async list(): Promise<ScoringParameter[]> {
    return this.parameters.map((parameter) => ({ ...parameter, rule: { ...parameter.rule } }));
  }

  async findById(id: string): Promise<ScoringParameter | null> {
    return this.parameters.find((parameter) => parameter.id === id) ?? null;
  }

  async create(_parameter: NewScoringParameter): Promise<ScoringParameter> {
    throw new Error('Création non utilisée dans ce test.');
  }

  async update(parameter: ScoringParameter): Promise<ScoringParameter | null> {
    return this.replace(parameter);
  }

  async saveAll(parameters: ScoringParameter[]): Promise<ScoringParameter[]> {
    return parameters.map((parameter) => {
      const saved = this.replace({ ...parameter, updatedAt: new Date('2026-03-01T00:00:00.000Z') });
      if (saved === null) {
        throw new Error(`Paramètre absent : ${parameter.id}`);
      }
      return saved;
    });
  }

  private replace(parameter: ScoringParameter): ScoringParameter | null {
    const index = this.parameters.findIndex((item) => item.id === parameter.id);
    if (index < 0) {
      return null;
    }
    this.parameters[index] = { ...parameter, rule: { ...parameter.rule } };
    return this.parameters[index];
  }
}

class MemoryCalculationRepository extends CalculationRepository {
  constructor(
    private readonly calculations: CalculationRecord[],
    private readonly targets: Target[],
  ) {
    super();
  }

  async create(calculation: NewCalculation): Promise<CalculationRecord> {
    const record: CalculationRecord = {
      ...calculation,
      id: `calculation-${this.calculations.length + 1}`,
      calculatedAt: new Date('2026-02-01T00:00:00.000Z'),
      inputSnapshot: structuredClone(calculation.inputSnapshot),
      criteriaSnapshot: structuredClone(calculation.criteriaSnapshot),
      parametersSnapshot: structuredClone(calculation.parametersSnapshot),
    };
    this.calculations.push(record);
    return record;
  }

  async findByIdForEntity(id: string, entityId: string): Promise<CalculationRecord | null> {
    const calculation = this.calculations.find((item) => item.id === id);
    if (calculation === undefined) {
      return null;
    }
    const target = this.targets.find((item) => item.id === calculation.targetId);
    return target?.entityId === entityId ? calculation : null;
  }

  async listForTarget(targetId: string, entityId: string): Promise<CalculationRecord[] | null> {
    const target = this.targets.find((item) => item.id === targetId && item.entityId === entityId);
    if (target === undefined) {
      return null;
    }
    return this.calculations.filter((calculation) => calculation.targetId === targetId);
  }
}

function present(value: string): FieldValue {
  return { value, origin: 'CSV', obtainedAt: OBTAINED_AT, retrievalStatus: 'PRESENT' };
}

function missing(): FieldValue {
  return { value: null, origin: null, obtainedAt: null, retrievalStatus: 'MISSING' };
}

function alphaTarget(): Target {
  return {
    id: 'target-alpha',
    siren: '111111111',
    name: 'Alpha Logiciels',
    entityId: horus.entityId,
    revenue: present('1200000'),
    employeeCount: present('12'),
    nafCode: present('6201Z'),
    region: present('Grand Est'),
    netIncome: present('85000'),
    latestScore: null,
    latestCompleteness: null,
    latestCalculatedAt: null,
    createdAt: OBTAINED_AT,
    updatedAt: OBTAINED_AT,
  };
}

function betaTarget(): Target {
  return {
    id: 'target-beta',
    siren: '222222222',
    name: 'Beta Conseil',
    entityId: strong.entityId,
    revenue: missing(),
    employeeCount: present('8'),
    nafCode: present('7022Z'),
    region: present('Grand Est'),
    netIncome: missing(),
    latestScore: null,
    latestCompleteness: null,
    latestCalculatedAt: null,
    createdAt: OBTAINED_AT,
    updatedAt: OBTAINED_AT,
  };
}
