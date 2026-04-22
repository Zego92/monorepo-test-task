import {
  ProcessEventUseCase,
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '@nt/application';
import { LimitCode } from '@nt/contracts';
import { SystemEventEntity } from '@nt/domain';
import { startHarness, type IntegrationHarness } from './harness.js';

describe('THREE_USER_DELETIONS · integration (burst)', () => {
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

  it('fires exactly once for 4 consecutive user.delete events', async () => {
    const base = new Date('2026-04-22T10:00:00.000Z').getTime();
    for (let i = 0; i < 4; i++) {
      const iso = new Date(base + i * 500).toISOString();
      await processEvent.execute(
        SystemEventEntity.fromUnknown({ userId: 600, scope: 'user.delete', date: iso }),
      );
    }
    const page = await repo.list({ userId: 600, pageSize: 50 });
    const hits = page.items.filter((n) => n.limit === LimitCode.ThreeUserDeletions);
    expect(hits).toHaveLength(1);
  });
});
