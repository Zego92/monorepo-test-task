import { LimitCode } from '@nt/contracts';
import { TopSecretReadRule } from './top-secret-read.rule.js';
import { FakeStateStore } from './__tests__/fake-state-store.js';
import { makeEvent } from './__tests__/event-factory.js';

describe('TopSecretReadRule', () => {
  const rule = new TopSecretReadRule();
  const store = new FakeStateStore();

  it('fires on top-secret.read', async () => {
    const result = await rule.evaluate(makeEvent({ userId: 7, scope: 'top-secret.read' }), store);
    expect(result?.limit).toBe(LimitCode.TopSecretRead);
    expect(result?.userId).toBe(7);
  });

  it('ignores other scopes', async () => {
    const cases = ['user.read', 'payment.read', 'top-secret.update', 'top-secret.delete'];
    for (const scope of cases) {
      const result = await rule.evaluate(makeEvent({ userId: 7, scope }), store);
      expect(result).toBeNull();
    }
  });
});
