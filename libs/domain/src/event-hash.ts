import { createHash } from 'node:crypto';
import type { LimitCode } from '@nt/contracts';
import { type SystemEventEntity } from './system-event.js';

export function computeTriggerEventHash(event: SystemEventEntity, limit: LimitCode): string {
  const payload = [event.userId, event.scope.raw, event.occurredAt.toISOString(), limit].join('|');
  return createHash('sha1').update(payload).digest('hex');
}
