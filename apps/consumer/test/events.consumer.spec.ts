import type { ProcessEventUseCase } from '@nt/application';
import type { SystemEventEntity } from '@nt/domain';
import {
  PoisonPillError,
  type BatchHandler,
  KafkaConsumerService,
  KafkaProducerService,
} from '@nt/infra-kafka';
import type { KafkaMessage } from 'kafkajs';
import { EventsConsumer } from '../src/events.consumer.js';

function makeMessage(value: Buffer | null): KafkaMessage {
  const size = value ? value.length : 0;
  return {
    key: null,
    value,
    timestamp: '0',
    size,
    attributes: 0,
    offset: '0',
    headers: {},
  } as unknown as KafkaMessage;
}

interface Harness {
  handler: BatchHandler;
  processExecute: jest.Mock;
  producerSend: jest.Mock;
}

async function createHarness(): Promise<Harness> {
  let captured: BatchHandler | undefined;
  const consumer = {
    subscribe: jest.fn(async (opts: { handler: BatchHandler }) => {
      captured = opts.handler;
    }),
  } as unknown as KafkaConsumerService;

  const producerSend = jest.fn().mockResolvedValue(undefined);
  const producer = { send: producerSend } as unknown as KafkaProducerService;

  const processExecute = jest.fn<Promise<void>, [SystemEventEntity]>();
  const processEvent = { execute: processExecute } as unknown as ProcessEventUseCase;

  const events = new EventsConsumer(consumer, producer, processEvent);
  await events.start();

  if (!captured) {
    throw new Error('EventsConsumer did not register a handler via subscribe()');
  }

  return { handler: captured, processExecute, producerSend };
}

describe('EventsConsumer.handle poison-pill classification', () => {
  it('P1: empty message value throws PoisonPillError and does not call processEvent', async () => {
    const { handler, processExecute } = await createHarness();
    const message = makeMessage(null);

    await expect(handler.handle(message)).rejects.toBeInstanceOf(PoisonPillError);
    await expect(handler.handle(message)).rejects.toThrow(/empty message value/);
    expect(processExecute).not.toHaveBeenCalled();
  });

  it('P2: invalid JSON throws PoisonPillError with cause and does not call processEvent', async () => {
    const { handler, processExecute } = await createHarness();
    const message = makeMessage(Buffer.from('not json at all', 'utf8'));

    let caught: unknown;
    try {
      await handler.handle(message);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PoisonPillError);
    const pp = caught as PoisonPillError;
    expect(pp.message).toMatch(/^invalid JSON:/);
    expect(pp.cause).toBeInstanceOf(SyntaxError);
    expect(processExecute).not.toHaveBeenCalled();
  });

  it('P3: schema violation throws PoisonPillError with cause and does not call processEvent', async () => {
    const { handler, processExecute } = await createHarness();
    const message = makeMessage(Buffer.from(JSON.stringify({ foo: 'bar' }), 'utf8'));

    let caught: unknown;
    try {
      await handler.handle(message);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PoisonPillError);
    const pp = caught as PoisonPillError;
    expect(pp.message).toMatch(/^schema violation:/);
    expect(pp.cause).toBeDefined();
    expect(processExecute).not.toHaveBeenCalled();
  });

  it('R1: infra error from processEvent.execute propagates as plain Error (not PoisonPillError)', async () => {
    const { handler, processExecute } = await createHarness();
    processExecute.mockRejectedValueOnce(new Error('redis down'));
    const payload = {
      userId: 42,
      scope: 'user.delete',
      date: new Date('2026-04-21T12:00:00Z').toISOString(),
    };
    const message = makeMessage(Buffer.from(JSON.stringify(payload), 'utf8'));

    let caught: unknown;
    try {
      await handler.handle(message);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Error);
    expect(caught instanceof PoisonPillError).toBe(false);
    expect((caught as Error).message).toBe('redis down');
    expect(processExecute).toHaveBeenCalledTimes(1);
  });
});
