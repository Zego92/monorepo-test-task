import {
  ProcessEventUseCase,
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '@nt/application';
import { LimitCode } from '@nt/contracts';
import { SystemEventEntity } from '@nt/domain';
import { startHarness, type IntegrationHarness } from './harness.js';

describe('TWO_USER_UPDATED_IN_1_MINUTE · integration (burst)', () => {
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

  it('fires exactly once for a burst of 5 user.update events inside 30s', async () => {
    const base = new Date('2026-04-22T10:00:00.000Z').getTime();
    for (let i = 0; i < 5; i++) {
      const iso = new Date(base + i * 2_000).toISOString();
      await processEvent.execute(
        SystemEventEntity.fromUnknown({ userId: 500, scope: 'user.update', date: iso }),
      );
    }
    const page = await repo.list({ userId: 500, pageSize: 50 });
    const hits = page.items.filter((n) => n.limit === LimitCode.TwoUserUpdatedIn1Minute);
    expect(hits).toHaveLength(1);
  });
});
