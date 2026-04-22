import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { LimitCode } from '@nt/contracts';
import { LimitsController } from '../src/limits/limits.controller.js';

describe('LimitsController (HTTP)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [LimitsController] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  it('GET /limits returns all known codes', async () => {
    const res = await request(app.getHttpServer()).get('/limits').expect(200);
    const codes = (res.body as Array<{ code: string }>).map((x) => x.code).sort();
    expect(codes).toEqual(
      [
        LimitCode.ThreeUserDeletions,
        LimitCode.TopSecretRead,
        LimitCode.TwoUserUpdatedIn1Minute,
      ].sort(),
    );
  });
});
