import { SystemEventEntity } from '@nt/domain';

export function makeEvent(params: {
  userId: number;
  scope: string;
  date?: string | Date;
}): SystemEventEntity {
  return SystemEventEntity.fromUnknown({
    userId: params.userId,
    scope: params.scope,
    date: params.date ?? new Date().toISOString(),
  });
}
