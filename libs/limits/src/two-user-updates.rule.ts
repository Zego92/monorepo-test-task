import { Inject, Injectable } from '@nestjs/common';
import { Action, LimitCode, Resource } from '@nt/contracts';
import { computeTriggerEventHash, type NewNotification, type SystemEventEntity } from '@nt/domain';
import type { ActivityStateStore, LimitRule } from '@nt/application';

export const TWO_USER_UPDATES_WINDOW_SECONDS = Symbol('TWO_USER_UPDATES_WINDOW_SECONDS');
export const TWO_USER_UPDATES_THRESHOLD = Symbol('TWO_USER_UPDATES_THRESHOLD');

@Injectable()
export class TwoUserUpdatedIn1MinuteRule implements LimitRule {
  readonly code = LimitCode.TwoUserUpdatedIn1Minute;

  constructor(
    @Inject(TWO_USER_UPDATES_WINDOW_SECONDS) private readonly windowSeconds: number,
    @Inject(TWO_USER_UPDATES_THRESHOLD) private readonly threshold: number,
  ) {}

  async evaluate(
    event: SystemEventEntity,
    state: ActivityStateStore,
  ): Promise<NewNotification | null> {
    if (event.scope.resource !== Resource.User || event.scope.action !== Action.Update) {
      return null;
    }

    const key = `limit:user-update-window:${event.userId}`;
    const count = await state.recordInWindow(key, event.occurredAt.getTime(), this.windowSeconds);

    if (count !== this.threshold) return null;

    return {
      userId: event.userId,
      limit: this.code,
      triggeredAt: event.occurredAt,
      triggerEventHash: computeTriggerEventHash(event, this.code),
    };
  }
}
