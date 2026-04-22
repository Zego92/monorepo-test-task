import { Inject, Injectable } from '@nestjs/common';
import type { ListNotificationsQuery } from '@nt/contracts';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationPage,
  type NotificationRepository,
} from '../ports/notification-repository.port.js';

@Injectable()
export class ListNotificationsUseCase {
  constructor(@Inject(NOTIFICATION_REPOSITORY) private readonly repo: NotificationRepository) {}

  execute(query: ListNotificationsQuery): Promise<NotificationPage> {
    return this.repo.list(query);
  }
}
