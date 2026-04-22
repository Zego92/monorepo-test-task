import { Inject, Injectable } from '@nestjs/common';
import { Action, LimitCode } from '@nt/contracts';
import { computeTriggerEventHash, type NewNotification, type SystemEventEntity } from '@nt/domain';
import type { ActivityStateStore, LimitRule } from '@nt/application';

export const THREE_DELETIONS_THRESHOLD = Symbol('THREE_DELETIONS_THRESHOLD');

const TTL_1H = 60 * 60;

@Injectable()
export class ThreeUserDeletionsRule implements LimitRule {
  readonly code = LimitCode.ThreeUserDeletions;

  constructor(@Inject(THREE_DELETIONS_THRESHOLD) private readonly threshold: number) {}

  async evaluate(
    event: SystemEventEntity,
    state: ActivityStateStore,
  ): Promise<NewNotification | null> {
    const key = this.streakKey(event.userId);

    if (event.scope.action !== Action.Delete) {
      await state.resetCounter(key);
      return null;
    }

    const { fired } = await state.incrementAndResetOnThreshold(key, TTL_1H, this.threshold);

    if (!fired) return null;

    return {
      userId: event.userId,
      limit: this.code,
      triggeredAt: event.occurredAt,
      triggerEventHash: computeTriggerEventHash(event, this.code),
    };
  }

  private streakKey(userId: number): string {
    return `limit:three-deletions:streak:${userId}`;
  }
}
