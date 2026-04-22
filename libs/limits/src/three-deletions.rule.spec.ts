import { LimitCode } from '@nt/contracts';
import { ThreeUserDeletionsRule } from './three-deletions.rule.js';
import { FakeStateStore } from './__tests__/fake-state-store.js';
import { makeEvent } from './__tests__/event-factory.js';

describe('ThreeUserDeletionsRule', () => {
  const subject = () => new ThreeUserDeletionsRule(3);
  const deletion = (userId: number, date: string) =>
    makeEvent({ userId, scope: 'user.delete', date });

  it('returns null on first and second delete', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    expect(await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store)).toBeNull();
    expect(await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store)).toBeNull();
  });

  it('triggers on the third consecutive delete', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store);
    const result = await rule.evaluate(deletion(1, '2025-01-01T00:00:02Z'), store);
    expect(result).not.toBeNull();
    expect(result?.limit).toBe(LimitCode.ThreeUserDeletions);
    expect(result?.userId).toBe(1);
  });

  it('resets streak on non-delete events', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store);
    await rule.evaluate(makeEvent({ userId: 1, scope: 'user.read' }), store);
    const result = await rule.evaluate(deletion(1, '2025-01-01T00:00:02Z'), store);
    expect(result).toBeNull();
  });

  it('does not trigger twice on the 4th delete without another two', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    for (let i = 0; i < 3; i += 1) {
      await rule.evaluate(deletion(1, `2025-01-01T00:00:0${i}Z`), store);
    }
    const fourth = await rule.evaluate(deletion(1, '2025-01-01T00:00:03Z'), store);
    expect(fourth).toBeNull();
  });

  it('tracks different users independently', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(2, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store);
    expect(await rule.evaluate(deletion(2, '2025-01-01T00:00:01Z'), store)).toBeNull();
  });

  it('uses only the atomic increment-and-reset primitive on the delete path', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    const atomicSpy = jest.spyOn(store, 'incrementAndResetOnThreshold');
    const incrementSpy = jest.spyOn(store, 'incrementCounter');
    const resetSpy = jest.spyOn(store, 'resetCounter');

    await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:02Z'), store);

    expect(atomicSpy).toHaveBeenCalledTimes(3);
    expect(incrementSpy).not.toHaveBeenCalled();
    expect(resetSpy).not.toHaveBeenCalled();
  });

  it('fires exactly once when two sequential evaluates bracket the threshold crossing', async () => {
    const rule = subject();
    const store = new FakeStateStore();
    await rule.evaluate(deletion(1, '2025-01-01T00:00:00Z'), store);
    await rule.evaluate(deletion(1, '2025-01-01T00:00:01Z'), store);

    const atomicSpy = jest.spyOn(store, 'incrementAndResetOnThreshold');

    const third = await rule.evaluate(deletion(1, '2025-01-01T00:00:02Z'), store);
    const fourth = await rule.evaluate(deletion(1, '2025-01-01T00:00:03Z'), store);

    expect(third).not.toBeNull();
    expect(fourth).toBeNull();

    expect(atomicSpy).toHaveBeenCalledTimes(2);
    expect(await atomicSpy.mock.results[0]?.value).toEqual({ value: 3, fired: true });
    expect(await atomicSpy.mock.results[1]?.value).toEqual({ value: 1, fired: false });
  });
});
