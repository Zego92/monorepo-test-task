import { Inject, Injectable } from '@nestjs/common';
import type { NotificationPublisher } from '@nt/application';
import type { PersistedNotification } from '@nt/contracts';
import { KafkaProducerService } from './kafka-producer.service.js';

export const KAFKA_NOTIFICATIONS_TOPIC = Symbol('KAFKA_NOTIFICATIONS_TOPIC');

@Injectable()
export class KafkaNotificationPublisher implements NotificationPublisher {
  constructor(
    private readonly producer: KafkaProducerService,
    @Inject(KAFKA_NOTIFICATIONS_TOPIC) private readonly topic: string,
  ) {}

  publish(notification: PersistedNotification): Promise<void> {
    return this.producer.send(this.topic, String(notification.userId), notification);
  }
}
