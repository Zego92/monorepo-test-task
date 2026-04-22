import { LimitCode, type PersistedNotification } from '@nt/contracts';
import type { Server } from 'socket.io';
import { NotificationsGateway } from '../src/realtime/notifications.gateway.js';

function makeNotification(id: string): PersistedNotification {
  return {
    id,
    userId: 1,
    limit: LimitCode.TopSecretRead,
    triggeredAt: new Date('2026-04-22T00:00:00.000Z'),
    triggerEventHash: `hash-${id}`,
    createdAt: new Date('2026-04-22T00:00:00.000Z'),
  };
}

function makeServerMock(): { server: Pick<Server, 'emit'>; emit: jest.Mock } {
  const emit = jest.fn();
  return { server: { emit } as unknown as Pick<Server, 'emit'>, emit };
}

function getPending(gateway: NotificationsGateway): PersistedNotification[] {
  return (gateway as unknown as { pendingEmits: PersistedNotification[] }).pendingEmits;
}

describe('NotificationsGateway', () => {
  it('buffers broadcast() calls when server is not yet bound', () => {
    const gateway = new NotificationsGateway();
    const n1 = makeNotification('1');
    const n2 = makeNotification('2');

    gateway.broadcast(n1);
    gateway.broadcast(n2);

    const pending = getPending(gateway);
    expect(pending).toHaveLength(2);
    expect(pending[0]!.id).toBe('1');
    expect(pending[1]!.id).toBe('2');
  });

  it('flushes pending emits in FIFO order on afterInit(server)', () => {
    const gateway = new NotificationsGateway();
    const { server, emit } = makeServerMock();

    const n1 = makeNotification('1');
    const n2 = makeNotification('2');
    const n3 = makeNotification('3');

    gateway.broadcast(n1);
    gateway.broadcast(n2);
    gateway.broadcast(n3);

    gateway.afterInit(server as Server);

    expect(emit).toHaveBeenCalledTimes(3);
    expect(emit.mock.calls[0]).toEqual(['notification.created', n1]);
    expect(emit.mock.calls[1]).toEqual(['notification.created', n2]);
    expect(emit.mock.calls[2]).toEqual(['notification.created', n3]);
    expect(getPending(gateway)).toHaveLength(0);
  });

  it('caps the pending buffer at 100 and drops the oldest on overflow', () => {
    const gateway = new NotificationsGateway();

    for (let i = 0; i < 101; i += 1) {
      gateway.broadcast(makeNotification(String(i)));
    }

    const pending = getPending(gateway);
    expect(pending).toHaveLength(100);
    expect(pending[0]!.id).toBe('1');
    expect(pending[pending.length - 1]!.id).toBe('100');
  });

  it('emits directly once the server is bound', () => {
    const gateway = new NotificationsGateway();
    const { server, emit } = makeServerMock();

    gateway.afterInit(server as Server);
    expect(emit).not.toHaveBeenCalled();

    const n = makeNotification('solo');
    gateway.broadcast(n);

    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('notification.created', n);
    expect(getPending(gateway)).toHaveLength(0);
  });
});
