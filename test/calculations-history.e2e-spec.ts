import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

const CODES = ['HISTORY_HORUS', 'HISTORY_STRONG'] as const;
const SIREN = '888888882';
const HORUS_TOKEN = 'history-horus-token';
const STRONG_TOKEN = 'history-strong-token';

const CSV = `siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net
${SIREN},Historique Beta,HISTORY_STRONG,,8,7022Z,Grand Est,
`;

describe('historique des calculs', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let createdParameterIds: string[] = [];
  let savedParameters: Prisma.ScoringParameterGetPayload<object>[] = [];

  beforeAll(async () => {
    loadEnvFile();
    prisma = new PrismaClient();
    await removeFixtures(prisma);
    if ((await prisma.scoringParameter.count()) === 0) {
      createdParameterIds = await createParameters(prisma);
    }
    savedParameters = await prisma.scoringParameter.findMany();

    await prisma.entity.create({
      data: {
        code: 'HISTORY_STRONG',
        name: 'History Strong',
        users: { create: { token: STRONG_TOKEN, displayName: 'History Strong' } },
      },
    });
    await prisma.entity.create({
      data: {
        code: 'HISTORY_HORUS',
        name: 'History Horus',
        users: { create: { token: HORUS_TOKEN, displayName: 'History Horus' } },
      },
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    if (createdParameterIds.length > 0) {
      await prisma.scoringParameter.deleteMany({ where: { id: { in: createdParameterIds } } });
    } else {
      for (const row of savedParameters) {
        await prisma.scoringParameter.update({
          where: { id: row.id },
          data: {
            weight: row.weight,
            active: row.active,
            operator: row.operator,
            ruleConfig: row.ruleConfig as Prisma.InputJsonValue,
            configVersion: row.configVersion,
          },
        });
      }
    }
    await removeFixtures(prisma);
    await prisma.$disconnect();
  });

  it('conserve l’ancien instantané quand les poids changent et rejoue ce score sans rien écrire', async () => {
    const server = app.getHttpServer();
    const imported = await request(server)
      .post('/targets/import')
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .attach('file', Buffer.from(CSV), 'historique.csv')
      .expect(200);

    const targetId = imported.body.imported[0].targetId as string;
    const originalScore = imported.body.imported[0].score as string;
    const history = await request(server)
      .get(`/targets/${targetId}/calculations`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    const original = history.body[0];
    const originalEmployeeWeight = criterionWeight(original, 'EMPLOYEE_COUNT');

    const parameters = await request(server)
      .get('/scoring-parameters')
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    const employee = parameters.body.find((item: { criterion: string }) => item.criterion === 'EMPLOYEE_COUNT');
    const nextWeight = employee.weight === '40' ? '20' : '40';
    await request(server)
      .patch(`/scoring-parameters/${employee.id}`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .send({ weight: nextWeight })
      .expect(200);

    const stored = await request(server)
      .get(`/calculations/${original.id}`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    expect(stored.body.score).toBe(originalScore);
    expect(criterionWeight(stored.body, 'EMPLOYEE_COUNT')).toBe(originalEmployeeWeight);
    expect(stored.body.parametersVersion).toBe(original.parametersVersion);

    await request(server)
      .get(`/calculations/${original.id}`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(404);
    await request(server)
      .get(`/targets/${targetId}/calculations`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(404);

    const recalculated = await request(server)
      .post(`/targets/${targetId}/recalculate`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(201);
    expect(recalculated.body.id).not.toBe(original.id);
    expect(criterionWeight(recalculated.body, 'EMPLOYEE_COUNT')).toBe(nextWeight);
    expect(recalculated.body.parametersVersion).toBeGreaterThan(original.parametersVersion);

    const replay = await request(server)
      .post(`/calculations/${original.id}/replay`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    expect(replay.body.calculation.score).toBe(originalScore);
    expect(replay.body.replayed.score).toBe(originalScore);
    expect(criterionWeight(replay.body.replayed, 'EMPLOYEE_COUNT')).toBe(originalEmployeeWeight);
    expect(replay.body.replayed.parametersVersion).toBeUndefined();

    const afterReplay = await request(server)
      .get(`/targets/${targetId}/calculations`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    expect(afterReplay.body).toHaveLength(2);
    expect(afterReplay.body[0].id).toBe(recalculated.body.id);
    expect(afterReplay.body[1].id).toBe(original.id);
    expect(afterReplay.body[1].score).toBe(originalScore);

    const target = await request(server)
      .get(`/targets/${targetId}`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    expect(target.body.latestScore).toBe(recalculated.body.score);

    if (createdParameterIds.length > 0) {
      expect(originalScore).toBe('58.33');
      expect(originalEmployeeWeight).toBe('20');
      expect(recalculated.body.score).toBe('68.75');
      expect(recalculated.body.completeness).toBe('66.67');
    }
  });
});

function criterionWeight(body: { evaluatedCriteria: { criterion: string; weight: string }[] }, criterion: string): string {
  const found = body.evaluatedCriteria.find((item) => item.criterion === criterion);
  if (found === undefined) {
    throw new Error(`Critère absent : ${criterion}`);
  }
  return found.weight;
}

function loadEnvFile(): void {
  if (process.env.DATABASE_URL) {
    return;
  }
  const content = readFileSync('.env', 'utf8');
  for (const line of content.split('\n')) {
    const separator = line.indexOf('=');
    if (separator <= 0 || line.startsWith('#')) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function removeFixtures(prisma: PrismaClient): Promise<void> {
  await prisma.calculation.deleteMany({
    where: { target: { OR: [{ siren: SIREN }, { entity: { code: { in: [...CODES] } } }] } },
  });
  await prisma.target.deleteMany({
    where: { OR: [{ siren: SIREN }, { entity: { code: { in: [...CODES] } } }] },
  });
  await prisma.user.deleteMany({ where: { entity: { code: { in: [...CODES] } } } });
  await prisma.entity.deleteMany({ where: { code: { in: [...CODES] } } });
}

async function createParameters(prisma: PrismaClient): Promise<string[]> {
  const rows = [
    { criterion: 'REVENUE' as const, weight: '30', operator: 'BETWEEN_INCLUSIVE' as const, ruleConfig: { min: '500000', max: '2000000' } },
    { criterion: 'EMPLOYEE_COUNT' as const, weight: '20', operator: 'BETWEEN_INCLUSIVE' as const, ruleConfig: { min: '5', max: '30' } },
    { criterion: 'NAF_CODE' as const, weight: '25', operator: 'STARTS_WITH_ANY' as const, ruleConfig: { prefixes: ['62', '63'] } },
    { criterion: 'REGION' as const, weight: '15', operator: 'EQUALS' as const, ruleConfig: { expected: 'Grand Est' } },
    { criterion: 'NET_INCOME' as const, weight: '10', operator: 'GREATER_THAN' as const, ruleConfig: { threshold: '0' } },
  ];
  const created = [];
  for (const row of rows) {
    created.push(await prisma.scoringParameter.create({ data: { ...row, active: true, configVersion: 1 } }));
  }
  return created.map((row) => row.id);
}
