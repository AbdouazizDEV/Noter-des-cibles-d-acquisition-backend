import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

const CODES = ['IMPORT_HORUS', 'IMPORT_STRONG'] as const;
const SIRENS = ['999999993', '999999994', '999999995'] as const;
const HORUS_TOKEN = 'import-horus-token';

const CSV = `siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net
999999993,Cible Import,IMPORT_HORUS,1200000,12,6201Z,Grand Est,85000
999999995,Cible Vide,IMPORT_HORUS,800000,,6202A,Grand Est,
999999994,Cible Strong,IMPORT_STRONG,800000,8,7022Z,Grand Est,
`;

describe('import CSV et registre HTTP', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let createdParameterIds: string[] = [];

  beforeAll(async () => {
    loadEnvFile();
    prisma = new PrismaClient();
    await removeFixtures(prisma);
    if ((await prisma.scoringParameter.count()) === 0) {
      createdParameterIds = await createParameters(prisma);
    }

    await prisma.entity.create({
      data: {
        code: 'IMPORT_HORUS',
        name: 'Import Horus',
        users: { create: { token: HORUS_TOKEN, displayName: 'Import Horus' } },
      },
    });
    await prisma.entity.create({
      data: {
        code: 'IMPORT_STRONG',
        name: 'Import Strong',
        users: { create: { token: 'import-strong-token', displayName: 'Import Strong' } },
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
    }
    await removeFixtures(prisma);
    await prisma.$disconnect();
  });

  it('expose le registre sans jeton et isole l’import par entité', async () => {
    const server = app.getHttpServer();

    const company = await request(server).get('/registre/222222222').expect(200);
    expect(company.body).toEqual({ siren: '222222222', effectif: 12, resultat_net: 50000 });
    await request(server).get('/registre/222222222?fail=true').expect(503);
    await request(server).get('/registre/000000001').expect(404);
    await request(server).get('/registre/222222222').expect(200);

    const imported = await request(server)
      .post('/targets/import')
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .attach('file', Buffer.from(CSV), 'cibles.csv')
      .expect(200);

    expect(imported.body.imported.map((row: { siren: string }) => row.siren)).toEqual(['999999993', '999999995']);
    expect(imported.body.rejected).toEqual([
      {
        line: 4,
        siren: '999999994',
        reason: "Cette ligne n'appartient pas à votre entité.",
      },
    ]);

    const completeId = imported.body.imported[0].targetId as string;
    const emptyId = imported.body.imported[1].targetId as string;

    const untouched = await request(server)
      .post(`/targets/${completeId}/enrich`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(200);
    expect(untouched.body.registryCalled).toBe(false);

    const noData = await request(server)
      .post(`/targets/${emptyId}/enrich`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(200);
    expect(noData.body.registryCalled).toBe(true);
    expect(noData.body.filled).toEqual([]);
    expect(noData.body.calculation).toBeNull();

    const outage = await request(server)
      .post(`/targets/${emptyId}/enrich?fail=true`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(200);
    expect(outage.body.unavailable).toEqual(['employeeCount', 'netIncome']);
    expect(outage.body.target.fields.employeeCount).toMatchObject({
      value: null,
      retrievalStatus: 'UNAVAILABLE',
    });
    expect(outage.body.target.fields.revenue).toMatchObject({ value: '800000', origin: 'CSV' });
    expect(outage.body.calculation).not.toBeNull();

    const again = await request(server)
      .post('/targets/import')
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .attach('file', Buffer.from(CSV), 'cibles.csv')
      .expect(200);
    expect(again.body.imported).toEqual([]);
    expect(again.body.rejected.map((row: { siren: string }) => row.siren)).toEqual([
      '999999993',
      '999999995',
      '999999994',
    ]);
  });
});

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
    where: { target: { OR: [{ siren: { in: [...SIRENS] } }, { entity: { code: { in: [...CODES] } } }] } },
  });
  await prisma.target.deleteMany({
    where: { OR: [{ siren: { in: [...SIRENS] } }, { entity: { code: { in: [...CODES] } } }] },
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
