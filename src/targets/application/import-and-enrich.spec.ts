import { CalculationRecord, NewCalculation } from '../../calculations/domain/calculation';
import { CalculationRepository } from '../../calculations/domain/calculation.repository';
import { RepositoryContext, UnitOfWork } from '../../core/application/unit-of-work';
import { NotFoundError } from '../../core/domain/domain-error';
import { Page } from '../../core/domain/page';
import { CurrentUser } from '../../identity/domain/current-user';
import { Entity } from '../../identity/domain/entity';
import { EntityRepository } from '../../identity/domain/entity.repository';
import { CompanyRegistry } from '../../registry/domain/company-registry';
import { RegistryCompany } from '../../registry/domain/registry-company';
import { RegistryUnavailableError } from '../../registry/domain/registry-unavailable.error';
import { FakeCompanyRegistry } from '../../registry/infrastructure/fake-company-registry';
import { INITIAL_SCORING_PARAMETERS } from '../../scoring/domain/initial-scoring-parameters';
import { ScoringParameter } from '../../scoring/domain/scoring-parameter';
import { ScoringParameterRepository } from '../../scoring/domain/scoring-parameter.repository';
import { NewScoringParameter } from '../../scoring/domain/scoring-parameter';
import { LatestScoreUpdate, NewTarget, Target } from '../domain/target';
import { ListTargetsQuery, TargetRepository } from '../domain/target.repository';
import { parseTargetCsv } from '../infrastructure/parse-target-csv';
import { EnrichTarget } from './enrich-target';
import { ImportTargets } from './import-targets';

const OBTAINED_AT = new Date('2026-04-01T00:00:00.000Z');

const SAMPLE = `siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net
111111111,Alpha Logiciels,Horus,1200000,12,6201Z,Grand Est,85000
222222222,Beta Conseil,Strong,,8,7022Z,Grand Est,
333333333,Gamma Data,Horus,3500000,45,6311Z,Île-de-France,-20000
444444444,Delta Info,Horus,800000,,6202A,Grand Est,
555555555,Epsilon Web,Strong,,,6312Z,Hauts-de-France,
`;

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

describe('import CSV et registre', () => {
  it('importe les lignes de l’entité, calcule le score initial et refuse un second passage', async () => {
    const world = createWorld();
    const rows = parseTargetCsv(SAMPLE);
    rows.push({
      line: 7,
      siren: '123',
      name: 'Mauvais',
      entity: 'Horus',
      revenue: 'abc',
      employeeCount: '',
      nafCode: '',
      region: '',
      netIncome: '',
      columnCount: 8,
    });

    const first = await world.importTargets.execute(horus, rows);
    expect(first.imported.map((row) => [row.name, row.score, row.completeness])).toEqual([
      ['Alpha Logiciels', '100.00', '100.00'],
      ['Gamma Data', '25.00', '100.00'],
      ['Delta Info', '100.00', '70.00'],
    ]);
    expect(first.rejected.map((row) => [row.siren, row.reason])).toEqual([
      ['222222222', "Cette ligne n'appartient pas à votre entité."],
      ['555555555', "Cette ligne n'appartient pas à votre entité."],
      ['123', 'Le SIREN doit contenir exactement 9 chiffres.'],
    ]);

    const second = await world.importTargets.execute(strong, rows);
    expect(second.imported.map((row) => [row.name, row.score, row.completeness])).toEqual([
      ['Beta Conseil', '58.33', '60.00'],
      ['Epsilon Web', '62.50', '40.00'],
    ]);
    const beta = world.targets.find((target) => target.siren === '222222222');
    expect(beta?.employeeCount).toMatchObject({ value: '8', origin: 'CSV', retrievalStatus: 'PRESENT' });
    expect(beta?.revenue.retrievalStatus).toBe('MISSING');

    const replay = await world.importTargets.execute(horus, parseTargetCsv(SAMPLE));
    expect(replay.imported).toEqual([]);
    expect(world.targets.filter((target) => target.siren === '111111111')).toHaveLength(1);
    expect(world.targets.find((target) => target.siren === '111111111')?.name).toBe('Alpha Logiciels');
  });

  it('complète les champs vides, conserve le CSV et n’appelle pas le registre si rien ne manque', async () => {
    const world = createWorld();
    await world.importTargets.execute(horus, parseTargetCsv(SAMPLE));
    await world.importTargets.execute(strong, parseTargetCsv(SAMPLE));
    const before = world.calculations.length;

    const alpha = await world.enrich.execute(horus, idOf(world, '111111111'));
    expect(alpha.registryCalled).toBe(false);
    expect(alpha.calculation).toBeNull();
    expect(world.registry.calls).toEqual([]);
    expect(world.calculations).toHaveLength(before);

    const beta = await world.enrich.execute(strong, idOf(world, '222222222'));
    expect(world.registry.calls).toEqual(['222222222']);
    expect(beta.filled).toEqual(['netIncome']);
    expect(beta.target.employeeCount).toMatchObject({ value: '8', origin: 'CSV' });
    expect(beta.target.netIncome).toMatchObject({
      value: '50000',
      origin: 'REGISTRY',
      obtainedAt: OBTAINED_AT,
      retrievalStatus: 'PRESENT',
    });
    expect(beta.calculation?.score).toBe('64.29');
    expect(beta.calculation?.completeness).toBe('70.00');

    const delta = await world.enrich.execute(horus, idOf(world, '444444444'));
    expect(delta.filled).toEqual(['employeeCount', 'netIncome']);
    expect(delta.target.revenue).toMatchObject({ value: '800000', origin: 'CSV' });
    expect(delta.target.employeeCount.value).toBe('18');
    expect(delta.calculation?.score).toBe('100.00');
    expect(delta.calculation?.completeness).toBe('100.00');
  });

  it('marque les champs vides indisponibles quand le registre échoue, sans inventer de valeur', async () => {
    const world = createWorld(new DownRegistry());
    await world.importTargets.execute(strong, parseTargetCsv(SAMPLE));
    const betaId = idOf(world, '222222222');

    const failed = await world.enrich.execute(strong, betaId);
    expect(failed.registryCalled).toBe(true);
    expect(failed.unavailable).toEqual(['netIncome']);
    expect(failed.filled).toEqual([]);
    expect(failed.target.netIncome).toEqual({
      value: null,
      origin: null,
      obtainedAt: null,
      retrievalStatus: 'UNAVAILABLE',
    });
    expect(failed.target.employeeCount.value).toBe('8');
    expect(failed.calculation?.score).toBe('58.33');
    expect(failed.calculation?.inputSnapshot.netIncome.retrievalStatus).toBe('UNAVAILABLE');
    expect(failed.calculation?.unavailableWeight).toBe('10');

    const simulated = await world.enrich.execute(strong, betaId, { simulateOutage: true });
    expect(simulated.calculation).not.toBeNull();
    expect(simulated.target.netIncome.value).toBeNull();
    expect(world.calculations).toHaveLength(4);
  });

  it('refuse à Horus l’enrichissement d’une cible Strong', async () => {
    const world = createWorld();
    await world.importTargets.execute(strong, parseTargetCsv(SAMPLE));
    await expect(world.enrich.execute(horus, idOf(world, '222222222'))).rejects.toBeInstanceOf(NotFoundError);
    expect(world.registry.calls).toEqual([]);
  });
});

function idOf(world: World, siren: string): string {
  const target = world.targets.find((item) => item.siren === siren);
  if (target === undefined) {
    throw new Error(`Cible absente : ${siren}`);
  }
  return target.id;
}

interface World {
  targets: Target[];
  calculations: CalculationRecord[];
  registry: CountingRegistry;
  importTargets: ImportTargets;
  enrich: EnrichTarget;
}

function createWorld(inner: CompanyRegistry = new FakeCompanyRegistry()): World {
  const targets: Target[] = [];
  const calculations: CalculationRecord[] = [];
  const parameters: ScoringParameter[] = INITIAL_SCORING_PARAMETERS.map((parameter) => ({
    id: `parameter-${parameter.code}`,
    criterion: parameter.code,
    weight: parameter.weight,
    active: parameter.active,
    rule: parameter.rule,
    configVersion: 1,
    updatedAt: OBTAINED_AT,
  }));
  const entities: Entity[] = [
    { id: horus.entityId, code: horus.entityCode, name: horus.entityName },
    { id: strong.entityId, code: strong.entityCode, name: strong.entityName },
  ];
  const registry = new CountingRegistry(inner);
  const unitOfWork = new MemoryUnitOfWork(entities, targets, parameters, calculations);
  return {
    targets,
    calculations,
    registry,
    importTargets: new ImportTargets(unitOfWork, () => OBTAINED_AT),
    enrich: new EnrichTarget(unitOfWork, registry, () => OBTAINED_AT),
  };
}

class CountingRegistry extends CompanyRegistry {
  readonly calls: string[] = [];

  constructor(private readonly inner: CompanyRegistry) {
    super();
  }

  async lookup(siren: string): Promise<RegistryCompany> {
    this.calls.push(siren);
    return this.inner.lookup(siren);
  }
}

class DownRegistry extends CompanyRegistry {
  async lookup(): Promise<RegistryCompany> {
    throw new RegistryUnavailableError('Le registre est indisponible.');
  }
}

class MemoryUnitOfWork extends UnitOfWork {
  constructor(
    entities: Entity[],
    targets: Target[],
    parameters: ScoringParameter[],
    calculations: CalculationRecord[],
  ) {
    super();
    this.repositories = {
      entities: new MemoryEntityRepository(entities),
      users: {} as RepositoryContext['users'],
      targets: new MemoryTargetRepository(targets),
      scoringParameters: new MemoryParameterRepository(parameters),
      calculations: new MemoryCalculationRepository(calculations, targets),
    };
  }

  private readonly repositories: RepositoryContext;

  async run<T>(work: (repositories: RepositoryContext) => Promise<T>): Promise<T> {
    return work(this.repositories);
  }
}

class MemoryEntityRepository extends EntityRepository {
  constructor(private readonly entities: Entity[]) {
    super();
  }

  async list(): Promise<Entity[]> {
    return this.entities;
  }

  async findByCode(code: string): Promise<Entity | null> {
    return this.entities.find((entity) => entity.code === code) ?? null;
  }

  async create(): Promise<Entity> {
    throw new Error('Création d’entité non utilisée.');
  }
}

class MemoryTargetRepository extends TargetRepository {
  private sequence = 0;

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

  async findBySiren(siren: string): Promise<Target | null> {
    return this.targets.find((target) => target.siren === siren) ?? null;
  }

  async create(target: NewTarget): Promise<Target> {
    const created: Target = {
      ...target,
      id: `target-${++this.sequence}`,
      latestScore: null,
      latestCompleteness: null,
      latestCalculatedAt: null,
      createdAt: OBTAINED_AT,
      updatedAt: OBTAINED_AT,
    };
    this.targets.push(created);
    return created;
  }

  async update(target: Target): Promise<Target | null> {
    const index = this.targets.findIndex((item) => item.id === target.id && item.entityId === target.entityId);
    if (index < 0) {
      return null;
    }
    this.targets[index] = { ...target };
    return this.targets[index];
  }

  async updateLatestScore(targetId: string, entityId: string, latest: LatestScoreUpdate): Promise<boolean> {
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
    return this.parameters;
  }

  async findById(): Promise<ScoringParameter | null> {
    return null;
  }

  async create(_parameter: NewScoringParameter): Promise<ScoringParameter> {
    throw new Error('Création de paramètre non utilisée.');
  }

  async update(): Promise<ScoringParameter | null> {
    return null;
  }

  async saveAll(): Promise<ScoringParameter[]> {
    return this.parameters;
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
      calculatedAt: OBTAINED_AT,
      inputSnapshot: structuredClone(calculation.inputSnapshot),
      criteriaSnapshot: structuredClone(calculation.criteriaSnapshot),
      parametersSnapshot: structuredClone(calculation.parametersSnapshot),
    };
    this.calculations.push(record);
    return record;
  }

  async findByIdForEntity(): Promise<CalculationRecord | null> {
    return null;
  }

  async listForTarget(targetId: string, entityId: string): Promise<CalculationRecord[] | null> {
    const target = this.targets.find((item) => item.id === targetId && item.entityId === entityId);
    return target === undefined ? null : this.calculations.filter((item) => item.targetId === targetId);
  }
}
