import { LimitCode, type PersistedNotification } from '@nt/contracts';
import { PoisonPillError } from '@nt/infra-kafka';
import type { KafkaMessage } from 'kafkajs';
import { type NotificationsGateway } from '../src/realtime/notifications.gateway.js';
import { NotificationsSubscriber } from '../src/realtime/notifications.subscriber.js';

type Captured = {
  topic: string;
  groupId: string;
  handler: {
    handle: (message: KafkaMessage) => Promise<void>;
    onPoisonPill?: (message: KafkaMessage, reason: string) => Promise<void> | void;
  };
};

function makeKafkaMock(): { service: { subscribe: jest.Mock }; captured: Captured[] } {
  const captured: Captured[] = [];
  const subscribe = jest.fn(async (opts: Captured) => {
    captured.push(opts);
  });
  return { service: { subscribe }, captured };
}

function makeGatewayMock(): Pick<NotificationsGateway, 'broadcast'> & {
  broadcast: jest.Mock;
} {
  return { broadcast: jest.fn() };
}

function makeKafkaMessage(
  value: Buffer | null,
  overrides: Partial<KafkaMessage> = {},
): KafkaMessage {
  return {
    key: Buffer.from('k'),
    value,
    timestamp: '0',
    size: value?.length ?? 0,
    attributes: 0,
    offset: '0',
    headers: {},
    ...overrides,
  } as unknown as KafkaMessage;
}

describe('NotificationsSubscriber', () => {
  it('subscribes in onApplicationBootstrap (not onModuleInit)', async () => {
    const { service, captured } = makeKafkaMock();
    const gateway = makeGatewayMock();
    const subscriber = new NotificationsSubscriber(
      service as never,
      gateway as unknown as NotificationsGateway,
    );

    expect(service.subscribe).not.toHaveBeenCalled();

    // If an onModuleInit exists, it must NOT subscribe
    const maybeInit = (subscriber as unknown as { onModuleInit?: () => Promise<void> | void })
      .onModuleInit;
    if (typeof maybeInit === 'function') {
      await maybeInit.call(subscriber);
      expect(service.subscribe).not.toHaveBeenCalled();
    }

    await subscriber.onApplicationBootstrap();
    expect(service.subscribe).toHaveBeenCalledTimes(1);
    expect(captured).toHaveLength(1);
  });

  it('registers an onPoisonPill callback that logs and does not throw', async () => {
    const { service, captured } = makeKafkaMock();
    const gateway = makeGatewayMock();
    const subscriber = new NotificationsSubscriber(
      service as never,
      gateway as unknown as NotificationsGateway,
    );

    await subscriber.onApplicationBootstrap();

    const opts = captured[0]!;
    expect(typeof opts.handler.onPoisonPill).toBe('function');

    const msg = makeKafkaMessage(Buffer.from('garbage'), {
      key: Buffer.from('42'),
      offset: '7',
    });

    await expect(
      Promise.resolve(opts.handler.onPoisonPill!(msg, 'bad payload')),
    ).resolves.not.toThrow();

    expect(gateway.broadcast).not.toHaveBeenCalled();
  });

  it('forwards valid payloads to the gateway and throws PoisonPillError on invalid JSON', async () => {
    const { service, captured } = makeKafkaMock();
    const gateway = makeGatewayMock();
    const subscriber = new NotificationsSubscriber(
      service as never,
      gateway as unknown as NotificationsGateway,
    );

    await subscriber.onApplicationBootstrap();
    const opts = captured[0]!;

    const valid: PersistedNotification = {
      id: 'n-1',
      userId: 42,
      limit: LimitCode.TopSecretRead,
      triggeredAt: new Date('2026-04-22T00:00:00.000Z'),
      triggerEventHash: 'hash-1',
      createdAt: new Date('2026-04-22T00:00:00.000Z'),
    };
    const validMsg = makeKafkaMessage(Buffer.from(JSON.stringify(valid), 'utf8'));
    await opts.handler.handle(validMsg);

    expect(gateway.broadcast).toHaveBeenCalledTimes(1);
    const arg = gateway.broadcast.mock.calls[0]![0] as PersistedNotification;
    expect(arg.id).toBe('n-1');
    expect(arg.userId).toBe(42);
    expect(arg.limit).toBe(LimitCode.TopSecretRead);
    expect(arg.triggeredAt).toBeInstanceOf(Date);

    const garbage = makeKafkaMessage(Buffer.from('not json', 'utf8'));
    await expect(opts.handler.handle(garbage)).rejects.toBeInstanceOf(PoisonPillError);

    const empty = makeKafkaMessage(null);
    await expect(opts.handler.handle(empty)).resolves.toBeUndefined();
  });
});
