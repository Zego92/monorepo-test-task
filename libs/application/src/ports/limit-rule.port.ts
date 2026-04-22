import type { LimitCode } from '@nt/contracts';
import type { NewNotification, SystemEventEntity } from '@nt/domain';
import type { ActivityStateStore } from './activity-state-store.port.js';

export interface LimitRule {
  readonly code: LimitCode;
  evaluate(event: SystemEventEntity, state: ActivityStateStore): Promise<NewNotification | null>;
}

export const LIMIT_RULES = Symbol('LIMIT_RULES');
