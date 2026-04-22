import { LimitCode } from '@nt/contracts';
import { TwoUserUpdatedIn1MinuteRule } from './two-user-updates.rule.js';
import { FakeStateStore } from './__tests__/fake-state-store.js';
import { makeEvent } from './__tests__/event-factory.js';

describe('TwoUserUpdatedIn1MinuteRule', () => {
  const subject = () => new TwoUserUpdatedIn1MinuteRule(60, 2);

  it('ignores non user.update events', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    const result = await rule.evaluate(makeEvent({ userId: 1, scope: 'payment.update' }), store);
    expect(result).toBeNull();
  });

  it('returns null on first update', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    const result = await rule.evaluate(
      makeEvent({ userId: 1, scope: 'user.update', date: '2025-01-01T00:00:00Z' }),
      store,
    );
    expect(result).toBeNull();
  });

  it('fires when 2 updates happen within 60s', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(
      makeEvent({ userId: 1, scope: 'user.update', date: '2025-01-01T00:00:00Z' }),
      store,
    );
    const result = await rule.evaluate(
      makeEvent({ userId: 1, scope: 'user.update', date: '2025-01-01T00:00:30Z' }),
      store,
    );
    expect(result?.limit).toBe(LimitCode.TwoUserUpdatedIn1Minute);
    expect(result?.userId).toBe(1);
  });

  it('does not fire when updates are spaced > 60s apart', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(
      makeEvent({ userId: 1, scope: 'user.update', date: '2025-01-01T00:00:00Z' }),
      store,
    );
    const result = await rule.evaluate(
      makeEvent({ userId: 1, scope: 'user.update', date: '2025-01-01T00:02:00Z' }),
      store,
    );
    expect(result).toBeNull();
  });
});

describe('TwoUserUpdatedIn1MinuteRule · fire-once-per-burst', () => {
  it('fires on the 2nd update within 60s, does NOT fire on the 3rd-5th in the same window', async () => {
    const store = new FakeStateStore();
    const rule = new TwoUserUpdatedIn1MinuteRule(60, 2);

    const t0 = new Date('2026-04-22T10:00:00Z');
    const at = (offsetMs: number) =>
      makeEvent({
        userId: 1,
        scope: 'user.update',
        date: new Date(t0.getTime() + offsetMs).toISOString(),
      });

    expect(await rule.evaluate(at(0), store)).toBeNull();
    const fired = await rule.evaluate(at(10_000), store);
    expect(fired?.limit).toBe(LimitCode.TwoUserUpdatedIn1Minute);
    expect(await rule.evaluate(at(20_000), store)).toBeNull();
    expect(await rule.evaluate(at(30_000), store)).toBeNull();
    expect(await rule.evaluate(at(40_000), store)).toBeNull();
  });

  it('fires again after the window is cleared and two fresh updates arrive', async () => {
    const store = new FakeStateStore();
    const rule = new TwoUserUpdatedIn1MinuteRule(60, 2);

    const at = (iso: string) => makeEvent({ userId: 1, scope: 'user.update', date: iso });

    await rule.evaluate(at('2026-04-22T10:00:00Z'), store);
    await rule.evaluate(at('2026-04-22T10:00:10Z'), store);

    expect(await rule.evaluate(at('2026-04-22T10:02:00Z'), store)).toBeNull();
    const refired = await rule.evaluate(at('2026-04-22T10:02:05Z'), store);
    expect(refired?.limit).toBe(LimitCode.TwoUserUpdatedIn1Minute);
  });

  it('non-User-Update events are ignored (no state mutation)', async () => {
    const store = new FakeStateStore();
    const recordSpy = jest.spyOn(store, 'recordInWindow');
    const rule = new TwoUserUpdatedIn1MinuteRule(60, 2);

    const result = await rule.evaluate(
      makeEvent({ userId: 1, scope: 'payment.create', date: '2026-04-22T10:00:00Z' }),
      store,
    );
    expect(result).toBeNull();
    expect(recordSpy).not.toHaveBeenCalled();
  });
});
