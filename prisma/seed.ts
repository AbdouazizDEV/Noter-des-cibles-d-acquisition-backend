import { Prisma, PrismaClient } from '@prisma/client';
import { inputsFromTarget, scoreParameterSet, toNewCalculation } from '../src/calculations/application/score-snapshot';
import { toCalculationCreate } from '../src/calculations/infrastructure/calculation.mapper';
import { assertValidWeights } from '../src/scoring/application/assert-valid-weights';
import { INITIAL_SCORING_PARAMETERS } from '../src/scoring/domain/initial-scoring-parameters';
import { ScoringParameter } from '../src/scoring/domain/scoring-parameter';
import { ComparisonRule } from '../src/scoring/domain/scoring.types';
import { formatScore } from '../src/scoring/domain/decimal-format';
import {
  toScoringParameter,
  toScoringParameterCreate,
} from '../src/scoring/infrastructure/scoring-parameter.mapper';
import { FieldValue, NewTarget } from '../src/targets/domain/target';
import { toTarget, toTargetCreate } from '../src/targets/infrastructure/target.mapper';

const OBTAINED_AT = new Date('2026-01-15T00:00:00.000Z');

const ENTITIES = [
  { code: 'HORUS', name: 'Horus' },
  { code: 'STRONG', name: 'Strong' },
] as const;

const USERS = [
  { token: 'horus-token', displayName: 'Analyste Horus', entityCode: 'HORUS' },
  { token: 'strong-token', displayName: 'Analyste Strong', entityCode: 'STRONG' },
] as const;

interface DemoCompany {
  siren: string;
  name: string;
  entityCode: 'HORUS' | 'STRONG';
  revenue: string | null;
  employeeCount: string | null;
  nafCode: string | null;
  region: string | null;
  netIncome: string | null;
  expectedScore: string;
  expectedCompleteness: string;
}

const COMPANIES: DemoCompany[] = [
  {
    siren: '111111111',
    name: 'Alpha Logiciels',
    entityCode: 'HORUS',
    revenue: '1200000',
    employeeCount: '12',
    nafCode: '6201Z',
    region: 'Grand Est',
    netIncome: '85000',
    expectedScore: '100.00',
    expectedCompleteness: '100.00',
  },
  {
    siren: '222222222',
    name: 'Beta Conseil',
    entityCode: 'STRONG',
    revenue: null,
    employeeCount: '8',
    nafCode: '7022Z',
    region: 'Grand Est',
    netIncome: null,
    expectedScore: '58.33',
    expectedCompleteness: '60.00',
  },
  {
    siren: '333333333',
    name: 'Gamma Data',
    entityCode: 'HORUS',
    revenue: '3500000',
    employeeCount: '45',
    nafCode: '6311Z',
    region: 'Île-de-France',
    netIncome: '-20000',
    expectedScore: '25.00',
    expectedCompleteness: '100.00',
  },
  {
    siren: '444444444',
    name: 'Delta Info',
    entityCode: 'HORUS',
    revenue: '800000',
    employeeCount: null,
    nafCode: '6202A',
    region: 'Grand Est',
    netIncome: null,
    expectedScore: '100.00',
    expectedCompleteness: '70.00',
  },
  {
    siren: '555555555',
    name: 'Epsilon Web',
    entityCode: 'STRONG',
    revenue: null,
    employeeCount: null,
    nafCode: '6312Z',
    region: 'Hauts-de-France',
    netIncome: null,
    expectedScore: '62.50',
    expectedCompleteness: '40.00',
  },
];

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const entities = await ensureEntities();
  await ensureUsers(entities);
  const parameters = await ensureParameters();
  const initial = usesInitialParameters(parameters);
  assertValidWeights(parameters);

  await prisma.$transaction(
    async (transaction) => {
      for (const company of COMPANIES) {
        await insertCompany(transaction, company, entities, parameters, initial);
      }
    },
    { timeout: 20_000 },
  );

  console.log('Jetons locaux : horus-token (Horus), strong-token (Strong).');
  console.log('Documentation : http://localhost:3000/api/docs');
}

async function ensureEntities(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const entity of ENTITIES) {
    const saved = await prisma.entity.upsert({
      where: { code: entity.code },
      update: {},
      create: { code: entity.code, name: entity.name },
    });
    ids.set(saved.code, saved.id);
    console.log(`Entité ${saved.code} prête.`);
  }
  return ids;
}

async function ensureUsers(entities: Map<string, string>): Promise<void> {
  for (const user of USERS) {
    const entityId = entities.get(user.entityCode);
    if (entityId === undefined) {
      throw new Error(`Entité absente : ${user.entityCode}.`);
    }
    await prisma.user.upsert({
      where: { token: user.token },
      update: {},
      create: { token: user.token, displayName: user.displayName, entityId },
    });
    console.log(`Utilisateur ${user.displayName} prêt.`);
  }
}

async function ensureParameters(): Promise<ScoringParameter[]> {
  const existing = await prisma.scoringParameter.findMany();
  if (existing.length === 0) {
    for (const parameter of INITIAL_SCORING_PARAMETERS) {
      await prisma.scoringParameter.create({
        data: toScoringParameterCreate({
          criterion: parameter.code,
          weight: parameter.weight,
          active: parameter.active,
          rule: parameter.rule,
          configVersion: 1,
        }),
      });
    }
    console.log('Cinq paramètres de notation créés, version 1.');
  } else {
    console.log('Paramètres de notation déjà présents : ils ne sont pas réécrits.');
  }

  const rows = await prisma.scoringParameter.findMany();
  return rows.map(toScoringParameter);
}

async function insertCompany(
  transaction: Prisma.TransactionClient,
  company: DemoCompany,
  entities: Map<string, string>,
  parameters: ScoringParameter[],
  initial: boolean,
): Promise<void> {
  const already = await transaction.target.findUnique({ where: { siren: company.siren } });
  if (already !== null) {
    console.log(`${company.name} (${company.siren}) existe déjà : aucune réécriture.`);
    return;
  }

  const entityId = entities.get(company.entityCode);
  if (entityId === undefined) {
    throw new Error(`Entité absente : ${company.entityCode}.`);
  }

  const draft: NewTarget = {
    siren: company.siren,
    name: company.name,
    entityId,
    revenue: csvField(company.revenue),
    employeeCount: csvField(company.employeeCount),
    nafCode: csvField(company.nafCode),
    region: csvField(company.region),
    netIncome: csvField(company.netIncome),
  };
  const created = toTarget(await transaction.target.create({ data: toTargetCreate(draft) }));
  const result = scoreParameterSet(inputsFromTarget(created), parameters);
  if (initial && (result.score !== company.expectedScore || result.completeness !== company.expectedCompleteness)) {
    throw new Error(
      `${company.name} : score ${result.score ?? 'null'} / ${result.completeness}, attendu ${company.expectedScore} / ${company.expectedCompleteness}.`,
    );
  }

  const calculation = await transaction.calculation.create({
    data: toCalculationCreate(toNewCalculation(created, parameters, result)),
  });
  await transaction.target.update({
    where: { id: created.id },
    data: {
      latestScore: result.score === null ? null : new Prisma.Decimal(formatScore(result.score)),
      latestCompleteness: new Prisma.Decimal(formatScore(result.completeness)),
      latestCalculatedAt: calculation.calculatedAt,
    },
  });
  console.log(`${company.name} importée : score ${result.score ?? 'null'}, complétude ${result.completeness}.`);
}

function csvField(value: string | null): FieldValue {
  if (value === null) {
    return { value: null, origin: null, obtainedAt: null, retrievalStatus: 'MISSING' };
  }
  return { value, origin: 'CSV', obtainedAt: OBTAINED_AT, retrievalStatus: 'PRESENT' };
}

function usesInitialParameters(parameters: readonly ScoringParameter[]): boolean {
  if (parameters.length !== INITIAL_SCORING_PARAMETERS.length) {
    return false;
  }
  return INITIAL_SCORING_PARAMETERS.every((expected) => {
    const found = parameters.find((parameter) => parameter.criterion === expected.code);
    return (
      found !== undefined &&
      found.active === expected.active &&
      found.weight === expected.weight &&
      sameRule(found.rule, expected.rule)
    );
  });
}

function sameRule(left: ComparisonRule, right: ComparisonRule): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
