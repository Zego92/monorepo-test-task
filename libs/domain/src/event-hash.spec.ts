import { LimitCode } from '@nt/contracts';
import { SystemEventEntity } from './system-event.js';
import { computeTriggerEventHash } from './event-hash.js';

describe('computeTriggerEventHash', () => {
  const event = SystemEventEntity.fromUnknown({
    userId: 42,
    scope: 'user.delete',
    date: '2025-04-01T05:19:30.478Z',
  });

  it('is deterministic for identical input', () => {
    expect(computeTriggerEventHash(event, LimitCode.ThreeUserDeletions)).toBe(
      computeTriggerEventHash(event, LimitCode.ThreeUserDeletions),
    );
  });

  it('differs per limit code', () => {
    expect(computeTriggerEventHash(event, LimitCode.ThreeUserDeletions)).not.toBe(
      computeTriggerEventHash(event, LimitCode.TopSecretRead),
    );
  });

  it('differs per event', () => {
    const other = SystemEventEntity.fromUnknown({
      userId: 42,
      scope: 'user.delete',
      date: '2025-04-01T05:19:31.000Z',
    });
    expect(computeTriggerEventHash(event, LimitCode.ThreeUserDeletions)).not.toBe(
      computeTriggerEventHash(other, LimitCode.ThreeUserDeletions),
    );
  });
});
