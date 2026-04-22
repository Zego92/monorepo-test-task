import type { LimitCode, Notification as NotificationDto } from '@nt/contracts';

export interface NewNotification {
  userId: number;
  limit: LimitCode;
  triggeredAt: Date;
  triggerEventHash: string;
}

export type PersistedNotification = NotificationDto;
