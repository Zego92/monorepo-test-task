import type { PersistedNotification } from '@nt/contracts';

export interface NotificationPublisher {
  publish(notification: PersistedNotification): Promise<void>;
}

export const NOTIFICATION_PUBLISHER = Symbol('NOTIFICATION_PUBLISHER');
