import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createPrismaMock } from '../utils/prisma.mock';
import { QueueService } from '../../src/common/services/queue.service';

describe('JWT Guard (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';

    const queueMock: Partial<QueueService> = {
      enqueueProfitImport: jest.fn(),
      enqueueBonusDistribute: jest.fn(),
      onModuleDestroy: jest.fn()
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule]
    })
      .overrideProvider(PrismaService)
      .useValue(createPrismaMock())
      .overrideProvider(QueueService)
      .useValue(queueMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/me without token should return 401', async () => {
    await request(app.getHttpServer()).get('/api/me').expect(401);
  });

  it('POST /api/auth/otp/setup without token should return 401', async () => {
    await request(app.getHttpServer()).post('/api/auth/otp/setup').expect(401);
  });
});
