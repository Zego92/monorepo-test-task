import { parseScope, systemEventSchema, type SystemEvent as SystemEventDto } from '@nt/contracts';
import type { Scope } from '@nt/contracts';

export class SystemEventEntity {
  readonly userId: number;
  readonly scope: Scope;
  readonly occurredAt: Date;

  private constructor(userId: number, scope: Scope, occurredAt: Date) {
    this.userId = userId;
    this.scope = scope;
    this.occurredAt = occurredAt;
  }

  static fromUnknown(raw: unknown): SystemEventEntity {
    const parsed: SystemEventDto = systemEventSchema.parse(raw);
    return new SystemEventEntity(parsed.userId, parseScope(parsed.scope), parsed.date);
  }

  toJSON(): SystemEventDto {
    return {
      userId: this.userId,
      scope: this.scope.raw,
      date: this.occurredAt,
    };
  }
}
