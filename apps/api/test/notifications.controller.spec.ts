import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import {
  LIMIT_DESCRIPTIONS,
  LimitCode,
  type ListNotificationsQuery,
  type PersistedNotification,
} from '@nt/contracts';
import {
  ListNotificationsUseCase,
  NOTIFICATION_REPOSITORY,
  type NotificationPage,
  type NotificationRepository,
} from '@nt/application';
import { NotificationsController } from '../src/notifications/notifications.controller.js';

class InMemoryRepo implements NotificationRepository {
  items: PersistedNotification[] = [
    {
      id: '1',
      userId: 42,
      limit: LimitCode.TopSecretRead,
      triggeredAt: new Date('2025-05-01T00:00:00.000Z'),
      triggerEventHash: 'hash-1',
      createdAt: new Date('2025-05-01T00:00:00.000Z'),
    },
  ];

  countByLimitCalls: Array<{ from?: Date; to?: Date }> = [];

  async insert(): Promise<PersistedNotification | null> {
    return null;
  }

  async list(query: ListNotificationsQuery): Promise<NotificationPage> {
    const filtered = this.items.filter(
      (n) =>
        (query.userId === undefined || n.userId === query.userId) &&
        (query.limit === undefined || n.limit === query.limit),
    );
    return { items: filtered.slice(0, query.pageSize), nextCursor: null };
  }

  async findById(id: string): Promise<PersistedNotification | null> {
    return this.items.find((n) => n.id === id) ?? null;
  }

  async countByLimit(from?: Date, to?: Date): Promise<Record<LimitCode, number>> {
    this.countByLimitCalls.push({ from, to });
    return {
      [LimitCode.ThreeUserDeletions]: 0,
      [LimitCode.TopSecretRead]: this.items.length,
      [LimitCode.TwoUserUpdatedIn1Minute]: 0,
    };
  }
}

describe('NotificationsController (HTTP)', () => {
  let app: INestApplication;
  let repo: InMemoryRepo;

  beforeAll(async () => {
    repo = new InMemoryRepo();
    const moduleRef = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [ListNotificationsUseCase, { provide: NOTIFICATION_REPOSITORY, useValue: repo }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    repo.countByLimitCalls.length = 0;
  });

  it('GET /notifications returns items', async () => {
    const res = await request(app.getHttpServer()).get('/notifications').expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].limit).toBe(LimitCode.TopSecretRead);
  });

  it('GET /notifications applies userId filter', async () => {
    const res = await request(app.getHttpServer()).get('/notifications?userId=42').expect(200);
    expect(res.body.items).toHaveLength(1);
    const none = await request(app.getHttpServer()).get('/notifications?userId=99').expect(200);
    expect(none.body.items).toHaveLength(0);
  });

  it('GET /notifications rejects invalid query', async () => {
    await request(app.getHttpServer()).get('/notifications?pageSize=abc').expect(400);
  });

  it('GET /notifications rejects unknown query params under .strict() → 400', async () => {
    const res = await request(app.getHttpServer()).get('/notifications?bogus=1').expect(400);
    expect(res.body.message).toBe('validation_error');
  });

  it('GET /notifications/:id returns 404 for missing', async () => {
    await request(app.getHttpServer()).get('/notifications/deadbeef').expect(404);
  });

  it('GET /notifications/summary counts by limit', async () => {
    const res = await request(app.getHttpServer()).get('/notifications/summary').expect(200);
    expect(res.body[LimitCode.TopSecretRead]).toBe(1);
    expect(LIMIT_DESCRIPTIONS[LimitCode.TopSecretRead]).toBeDefined();
  });

  it('GET /notifications/summary rejects non-ISO from → 400', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications/summary?from=xyz')
      .expect(400);
    expect(res.body.message).toBe('validation_error');
    expect(Array.isArray(res.body.issues)).toBe(true);
  });

  it('GET /notifications/summary coerces ISO-8601 from/to into Date on repo call', async () => {
    await request(app.getHttpServer())
      .get('/notifications/summary?from=2026-04-21T00:00:00.000Z&to=2026-04-22T00:00:00.000Z')
      .expect(200);
    expect(repo.countByLimitCalls).toHaveLength(1);
    const call = repo.countByLimitCalls[0]!;
    const { from, to } = call;
    expect(from).toBeInstanceOf(Date);
    expect(to).toBeInstanceOf(Date);
    expect(from?.toISOString()).toBe('2026-04-21T00:00:00.000Z');
    expect(to?.toISOString()).toBe('2026-04-22T00:00:00.000Z');
  });

  it('GET /notifications/summary rejects unknown query params under .strict() → 400', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications/summary?bogus=1')
      .expect(400);
    expect(res.body.message).toBe('validation_error');
  });
});
