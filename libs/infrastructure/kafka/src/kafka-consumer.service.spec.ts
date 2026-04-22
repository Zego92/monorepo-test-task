import type { Consumer, EachBatchPayload, KafkaMessage } from 'kafkajs';
import { KafkaConsumerService, PoisonPillError, type BatchHandler } from './index.js';
import { type KafkaClientService } from './kafka-client.service.js';

type EachBatchFn = (payload: EachBatchPayload) => Promise<void>;

function makeMessage(offset: string, value = '{}'): KafkaMessage {
  return {
    key: null,
    value: Buffer.from(value),
    timestamp: '0',
    size: Buffer.byteLength(value),
    attributes: 0,
    offset,
    headers: {},
  } as unknown as KafkaMessage;
}

type BatchPayloadOverrides = {
  isRunning?: () => boolean;
  isStale?: () => boolean;
  commitOffsetsIfNecessary?: jest.Mock;
};

type TestBatchPayload = EachBatchPayload & {
  resolveOffset: jest.Mock;
  heartbeat: jest.Mock;
  commitOffsetsIfNecessary: jest.Mock;
};

function makeBatchPayload(
  messages: KafkaMessage[],
  overrides?: BatchPayloadOverrides,
): TestBatchPayload {
  const resolveOffset = jest.fn();
  const heartbeat = jest.fn().mockResolvedValue(undefined);
  const commitOffsetsIfNecessary =
    overrides?.commitOffsetsIfNecessary ?? jest.fn().mockResolvedValue(undefined);
  const lastOffset = messages[messages.length - 1]?.offset ?? '-1';
  const payload = {
    resolveOffset,
    heartbeat,
    commitOffsetsIfNecessary,
    isRunning: overrides?.isRunning ?? (() => true),
    isStale: overrides?.isStale ?? (() => false),
    batch: {
      topic: 'test.topic',
      partition: 0,
      messages,
      lastOffset: () => lastOffset,
    },
  };
  return payload as unknown as TestBatchPayload;
}

interface Harness {
  service: KafkaConsumerService;
  consumer: { commitOffsets: jest.Mock; commitOffsetsIfNecessary: jest.Mock } & Consumer;
  commitOffsets: jest.Mock;
  commitOffsetsIfNecessary: jest.Mock;
  runEachBatch: (payload: EachBatchPayload) => Promise<void>;
  subscribe: (handler: BatchHandler) => Promise<void>;
}

function createHarness(): Harness {
  let capturedEachBatch: EachBatchFn | undefined;
  const commitOffsets = jest.fn().mockResolvedValue(undefined);
  const commitOffsetsIfNecessary = jest.fn().mockResolvedValue(undefined);
  const consumer = {
    connect: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn().mockResolvedValue(undefined),
    run: jest.fn((cfg: { eachBatch: EachBatchFn }) => {
      capturedEachBatch = cfg.eachBatch;
      return Promise.resolve();
    }),
    disconnect: jest.fn().mockResolvedValue(undefined),
    stop: jest.fn().mockResolvedValue(undefined),
    commitOffsets,
    commitOffsetsIfNecessary,
  } as unknown as { commitOffsets: jest.Mock; commitOffsetsIfNecessary: jest.Mock } & Consumer;

  const client = {
    createConsumer: jest.fn(() => consumer),
  } as unknown as KafkaClientService;

  const service = new KafkaConsumerService(client);

  const subscribe = (handler: BatchHandler): Promise<void> =>
    service.subscribe({ topic: 'test.topic', groupId: 'test.group', handler });

  const runEachBatch = (payload: EachBatchPayload): Promise<void> => {
    if (!capturedEachBatch) {
      throw new Error('eachBatch was never registered');
    }
    return capturedEachBatch(payload);
  };

  return {
    service,
    consumer,
    commitOffsets,
    commitOffsetsIfNecessary,
    runEachBatch,
    subscribe,
  };
}

describe('KafkaConsumerService eachBatch classification', () => {
  it('Scenario A: poison pill goes to DLQ, offset is resolved, commitOffsetsIfNecessary is called, no batch-final commitOffsets', async () => {
    const harness = createHarness();
    const handler: BatchHandler = {
      handle: jest.fn().mockRejectedValue(new PoisonPillError('bad json')),
      onPoisonPill: jest.fn().mockResolvedValue(undefined),
    };
    await harness.subscribe(handler);

    const message = makeMessage('42');
    const payload = makeBatchPayload([message]);

    await expect(harness.runEachBatch(payload)).resolves.toBeUndefined();

    expect(handler.onPoisonPill).toHaveBeenCalledTimes(1);
    expect(handler.onPoisonPill).toHaveBeenCalledWith(message, 'bad json');
    expect(payload.resolveOffset).toHaveBeenCalledTimes(1);
    expect(payload.resolveOffset).toHaveBeenCalledWith('42');
    expect(payload.commitOffsetsIfNecessary.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });

  it('Scenario B: retriable error bubbles up, no DLQ, offset not resolved, no commit', async () => {
    const harness = createHarness();
    const handler: BatchHandler = {
      handle: jest.fn().mockRejectedValue(new Error('redis down')),
      onPoisonPill: jest.fn(),
    };
    await harness.subscribe(handler);

    const message = makeMessage('7');
    const payload = makeBatchPayload([message]);

    await expect(harness.runEachBatch(payload)).rejects.toThrow('redis down');

    expect(handler.onPoisonPill).not.toHaveBeenCalled();
    expect(payload.resolveOffset).not.toHaveBeenCalled();
    expect(payload.commitOffsetsIfNecessary).not.toHaveBeenCalled();
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });

  it('Scenario C: poison pill but DLQ publish fails — do not resolve offset, rethrow, no commit', async () => {
    const harness = createHarness();
    const handler: BatchHandler = {
      handle: jest.fn().mockRejectedValue(new PoisonPillError('bad json')),
      onPoisonPill: jest.fn().mockRejectedValue(new Error('dlq publish failed')),
    };
    await harness.subscribe(handler);

    const message = makeMessage('99');
    const payload = makeBatchPayload([message]);

    await expect(harness.runEachBatch(payload)).rejects.toThrow('dlq publish failed');

    expect(handler.onPoisonPill).toHaveBeenCalledTimes(1);
    expect(handler.onPoisonPill).toHaveBeenCalledWith(message, 'bad json');
    expect(payload.resolveOffset).not.toHaveBeenCalled();
    expect(payload.commitOffsetsIfNecessary).not.toHaveBeenCalled();
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });
});

describe('KafkaConsumerService · offset discipline', () => {
  it('Scenario D: happy path — resolveOffset + commitOffsetsIfNecessary per message, no commitOffsets', async () => {
    const harness = createHarness();
    const handler: BatchHandler = { handle: jest.fn().mockResolvedValue(undefined) };
    await harness.subscribe(handler);

    const messages = [makeMessage('10'), makeMessage('11'), makeMessage('12')];
    const payload = makeBatchPayload(messages);

    await expect(harness.runEachBatch(payload)).resolves.toBeUndefined();

    expect(handler.handle).toHaveBeenCalledTimes(3);
    expect(payload.resolveOffset).toHaveBeenCalledTimes(3);
    expect(payload.resolveOffset).toHaveBeenNthCalledWith(1, '10');
    expect(payload.resolveOffset).toHaveBeenNthCalledWith(2, '11');
    expect(payload.resolveOffset).toHaveBeenNthCalledWith(3, '12');
    expect(payload.commitOffsetsIfNecessary).toHaveBeenCalledTimes(3);
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });

  it('Scenario E: isStale() after 2nd message — resolves + commits exactly the processed prefix', async () => {
    const harness = createHarness();
    const handler: BatchHandler = { handle: jest.fn().mockResolvedValue(undefined) };
    await harness.subscribe(handler);

    let processed = 0;
    const messages = [makeMessage('10'), makeMessage('11'), makeMessage('12')];
    const payload = makeBatchPayload(messages, {
      isStale: () => processed >= 2,
    });
    handler.handle = jest.fn(async () => {
      processed += 1;
    });

    await expect(harness.runEachBatch(payload)).resolves.toBeUndefined();

    expect(handler.handle).toHaveBeenCalledTimes(2);
    expect(payload.resolveOffset).toHaveBeenCalledTimes(2);
    expect(payload.resolveOffset).toHaveBeenNthCalledWith(1, '10');
    expect(payload.resolveOffset).toHaveBeenNthCalledWith(2, '11');
    expect(payload.commitOffsetsIfNecessary).toHaveBeenCalledTimes(2);
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });

  it('Scenario F: isRunning() becomes false after 1st message — resolves + commits exactly the processed prefix', async () => {
    const harness = createHarness();
    const handler: BatchHandler = { handle: jest.fn().mockResolvedValue(undefined) };
    await harness.subscribe(handler);

    let processed = 0;
    const messages = [makeMessage('10'), makeMessage('11'), makeMessage('12')];
    const payload = makeBatchPayload(messages, {
      isRunning: () => processed < 1,
    });
    handler.handle = jest.fn(async () => {
      processed += 1;
    });

    await expect(harness.runEachBatch(payload)).resolves.toBeUndefined();

    expect(handler.handle).toHaveBeenCalledTimes(1);
    expect(payload.resolveOffset).toHaveBeenCalledTimes(1);
    expect(payload.resolveOffset).toHaveBeenCalledWith('10');
    expect(payload.commitOffsetsIfNecessary).toHaveBeenCalledTimes(1);
    expect(harness.commitOffsets).not.toHaveBeenCalled();
  });
});

describe('KafkaConsumerService.onModuleDestroy · graceful drain', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('calls consumer.stop() before consumer.disconnect() when stop() resolves fast', async () => {
    const harness = createHarness();
    const handler: BatchHandler = { handle: jest.fn().mockResolvedValue(undefined) };
    await harness.subscribe(handler);

    const callOrder: string[] = [];
    (harness.consumer as unknown as { stop: jest.Mock }).stop = jest.fn(async () => {
      callOrder.push('stop');
    });
    (harness.consumer.disconnect as jest.Mock).mockImplementation(async () => {
      callOrder.push('disconnect');
    });

    await harness.service.onModuleDestroy();

    expect(callOrder).toEqual(['stop', 'disconnect']);
  });

  it('falls back to disconnect() after 5s timeout if stop() hangs', async () => {
    jest.useFakeTimers();
    const harness = createHarness();
    const handler: BatchHandler = { handle: jest.fn().mockResolvedValue(undefined) };
    await harness.subscribe(handler);

    const stop = jest.fn(() => new Promise<void>(() => undefined));
    (harness.consumer as unknown as { stop: jest.Mock }).stop = stop;

    const destroyPromise = harness.service.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(5_000);
    await destroyPromise;

    expect(stop).toHaveBeenCalledTimes(1);
    expect(harness.consumer.disconnect).toHaveBeenCalledTimes(1);
  });

  it('is a no-op when nothing was subscribed', async () => {
    const harness = createHarness();

    await expect(harness.service.onModuleDestroy()).resolves.toBeUndefined();

    expect(harness.consumer.disconnect).not.toHaveBeenCalled();
  });
});
