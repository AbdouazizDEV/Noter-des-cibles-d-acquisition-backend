import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

const CODES = ['TEST_HORUS', 'TEST_STRONG'] as const;
const HORUS_TOKEN = 'test-horus-token';
const STRONG_TOKEN = 'test-strong-token';

describe('permissions HTTP', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let strongTargetId = '';

  beforeAll(async () => {
    loadEnvFile();
    prisma = new PrismaClient();
    await removeFixtures(prisma);

    const strong = await prisma.entity.create({
      data: {
        code: 'TEST_STRONG',
        name: 'Strong test',
        users: { create: { token: STRONG_TOKEN, displayName: 'Strong test' } },
        targets: { create: { siren: '999999992', name: 'Cible Strong' } },
      },
      include: { targets: true },
    });
    strongTargetId = strong.targets[0].id;
    await prisma.entity.create({
      data: {
        code: 'TEST_HORUS',
        name: 'Horus test',
        users: { create: { token: HORUS_TOKEN, displayName: 'Horus test' } },
        targets: { create: { siren: '999999991', name: 'Cible Horus' } },
      },
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await removeFixtures(prisma);
    await prisma.$disconnect();
  });

  it('refuse un appel sans jeton', async () => {
    await request(app.getHttpServer()).get('/targets').expect(401);
  });

  it('ne montre à Horus que ses cibles et répond 404 pour une cible Strong', async () => {
    const list = await request(app.getHttpServer())
      .get('/targets')
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(200);

    expect(list.body.items.map((item: { name: string }) => item.name)).toEqual(['Cible Horus']);

    await request(app.getHttpServer())
      .get(`/targets/${strongTargetId}`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/targets/${strongTargetId}/recalculate`)
      .set('X-USER-TOKEN', HORUS_TOKEN)
      .expect(404);

    const own = await request(app.getHttpServer())
      .get(`/targets/${strongTargetId}`)
      .set('X-USER-TOKEN', STRONG_TOKEN)
      .expect(200);
    expect(own.body.name).toBe('Cible Strong');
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
  await prisma.calculation.deleteMany({ where: { target: { entity: { code: { in: [...CODES] } } } } });
  await prisma.target.deleteMany({ where: { entity: { code: { in: [...CODES] } } } });
  await prisma.user.deleteMany({ where: { entity: { code: { in: [...CODES] } } } });
  await prisma.entity.deleteMany({ where: { code: { in: [...CODES] } } });
}
