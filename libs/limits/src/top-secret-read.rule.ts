import { Injectable } from '@nestjs/common';
import { Action, LimitCode, Resource } from '@nt/contracts';
import { computeTriggerEventHash, type NewNotification, type SystemEventEntity } from '@nt/domain';
import type { ActivityStateStore, LimitRule } from '@nt/application';

@Injectable()
export class TopSecretReadRule implements LimitRule {
  readonly code = LimitCode.TopSecretRead;

  async evaluate(
    event: SystemEventEntity,
    _state: ActivityStateStore,
  ): Promise<NewNotification | null> {
    if (event.scope.resource !== Resource.TopSecret || event.scope.action !== Action.Read) {
      return null;
    }
    return {
      userId: event.userId,
      limit: this.code,
      triggeredAt: event.occurredAt,
      triggerEventHash: computeTriggerEventHash(event, this.code),
    };
  }
}
