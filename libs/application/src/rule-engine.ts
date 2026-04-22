import { Inject, Injectable } from '@nestjs/common';
import { type NewNotification, type SystemEventEntity } from '@nt/domain';
import {
  ACTIVITY_STATE_STORE,
  type ActivityStateStore,
} from './ports/activity-state-store.port.js';
import { LIMIT_RULES, type LimitRule } from './ports/limit-rule.port.js';

@Injectable()
export class RuleEngine {
  constructor(
    @Inject(LIMIT_RULES) private readonly rules: LimitRule[],
    @Inject(ACTIVITY_STATE_STORE) private readonly state: ActivityStateStore,
  ) {}

  async evaluate(event: SystemEventEntity): Promise<NewNotification[]> {
    const results = await Promise.all(
      this.rules.map((rule) =>
        rule.evaluate(event, this.state).catch((error) => {
          const err = error instanceof Error ? error : new Error(String(error));
          return { __error: err, code: rule.code } as const;
        }),
      ),
    );

    const notifications: NewNotification[] = [];
    for (const result of results) {
      if (result && 'triggeredAt' in result) {
        notifications.push(result);
      } else if (result && '__error' in result) {
        throw new RuleEvaluationError(result.code, result.__error);
      }
    }
    return notifications;
  }
}

export class RuleEvaluationError extends Error {
  constructor(
    readonly limitCode: string,
    readonly cause: Error,
  ) {
    super(`Rule ${limitCode} failed: ${cause.message}`);
    this.name = 'RuleEvaluationError';
  }
}
