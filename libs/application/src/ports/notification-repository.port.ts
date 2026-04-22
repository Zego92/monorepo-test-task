import type { LimitCode, ListNotificationsQuery, PersistedNotification } from '@nt/contracts';
import type { NewNotification } from '@nt/domain';

export interface NotificationPage {
  items: PersistedNotification[];
  nextCursor: string | null;
}

export interface NotificationRepository {
  insert(notification: NewNotification): Promise<PersistedNotification | null>;

  list(query: ListNotificationsQuery): Promise<NotificationPage>;

  findById(id: string): Promise<PersistedNotification | null>;

  countByLimit(from?: Date, to?: Date): Promise<Record<LimitCode, number>>;
}

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');
