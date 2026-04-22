import {
  ProcessEventUseCase,
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '@nt/application';
import { LimitCode } from '@nt/contracts';
import { SystemEventEntity } from '@nt/domain';
import { startHarness, type IntegrationHarness } from './harness.js';

describe('limit rules (integration)', () => {
  let harness: IntegrationHarness;
  let processEvent: ProcessEventUseCase;
  let repo: NotificationRepository;

  beforeAll(async () => {
    harness = await startHarness();
    processEvent = harness.app.get(ProcessEventUseCase);
    repo = harness.app.get<NotificationRepository>(NOTIFICATION_REPOSITORY, { strict: false });
  }, 180_000);

  afterAll(async () => {
    await harness?.close();
  }, 60_000);

  const event = (userId: number, scope: string, isoDate: string): SystemEventEntity =>
    SystemEventEntity.fromUnknown({ userId, scope, date: isoDate });

  it('persists a TOP_SECRET_READ notification', async () => {
    await processEvent.execute(event(101, 'top-secret.read', '2025-05-01T00:00:00.000Z'));
    const page = await repo.list({ userId: 101, pageSize: 10 });
    expect(page.items.map((i) => i.limit)).toContain(LimitCode.TopSecretRead);
  });

  it('triggers 3_USER_DELETIONS only on the third consecutive delete', async () => {
    await processEvent.execute(event(102, 'user.delete', '2025-05-01T00:00:00.000Z'));
    await processEvent.execute(event(102, 'payment.delete', '2025-05-01T00:00:01.000Z'));
    let page = await repo.list({ userId: 102, pageSize: 10 });
    expect(page.items.find((i) => i.limit === LimitCode.ThreeUserDeletions)).toBeUndefined();

    await processEvent.execute(event(102, 'user.delete', '2025-05-01T00:00:02.000Z'));
    page = await repo.list({ userId: 102, pageSize: 10 });
    expect(page.items.find((i) => i.limit === LimitCode.ThreeUserDeletions)).toBeDefined();
  });

  it('resets streak when non-delete is observed', async () => {
    await processEvent.execute(event(103, 'user.delete', '2025-05-01T00:00:00.000Z'));
    await processEvent.execute(event(103, 'user.delete', '2025-05-01T00:00:01.000Z'));
    await processEvent.execute(event(103, 'user.read', '2025-05-01T00:00:02.000Z'));
    await processEvent.execute(event(103, 'user.delete', '2025-05-01T00:00:03.000Z'));
    const page = await repo.list({ userId: 103, pageSize: 10 });
    expect(page.items.find((i) => i.limit === LimitCode.ThreeUserDeletions)).toBeUndefined();
  });

  it('triggers 2_USER_UPDATED_IN_1MINUTE on two user.update inside window', async () => {
    await processEvent.execute(event(104, 'user.update', '2025-05-01T00:00:00.000Z'));
    await processEvent.execute(event(104, 'user.update', '2025-05-01T00:00:30.000Z'));
    const page = await repo.list({ userId: 104, pageSize: 10 });
    expect(page.items.find((i) => i.limit === LimitCode.TwoUserUpdatedIn1Minute)).toBeDefined();
  });

  it('is idempotent on replay (same event, same limit)', async () => {
    const ev = event(105, 'top-secret.read', '2025-05-01T00:00:00.000Z');
    await processEvent.execute(ev);
    await processEvent.execute(ev);
    const page = await repo.list({ userId: 105, pageSize: 10 });
    const topSecretNotifications = page.items.filter((i) => i.limit === LimitCode.TopSecretRead);
    expect(topSecretNotifications).toHaveLength(1);
  });
});
