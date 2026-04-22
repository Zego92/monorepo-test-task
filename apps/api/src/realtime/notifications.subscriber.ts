import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { notificationSchema, type PersistedNotification } from '@nt/contracts';
import { KafkaConsumerService, PoisonPillError } from '@nt/infra-kafka';
import type { KafkaMessage } from 'kafkajs';
import { NotificationsGateway } from './notifications.gateway.js';

@Injectable()
export class NotificationsSubscriber implements OnApplicationBootstrap {
  private readonly logger = new Logger(NotificationsSubscriber.name);

  constructor(
    private readonly kafka: KafkaConsumerService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const topic = process.env.KAFKA_NOTIFICATIONS_TOPIC ?? 'notification.created';
    const groupId = process.env.KAFKA_NOTIFICATIONS_GROUP ?? 'nt-api-notifications';

    await this.kafka.subscribe({
      topic,
      groupId,
      handler: {
        handle: async (message: KafkaMessage) => {
          const raw = message.value?.toString('utf8');
          if (!raw) return;
          let parsed: PersistedNotification;
          try {
            parsed = notificationSchema.parse(JSON.parse(raw)) as PersistedNotification;
          } catch (err) {
            throw new PoisonPillError(err instanceof Error ? err.message : String(err));
          }
          this.gateway.broadcast(parsed);
        },
        onPoisonPill: (message, reason) => {
          this.logger.warn(
            `poison pill on ${topic} · offset=${message.offset} key=${message.key?.toString() ?? 'null'} reason=${reason}`,
          );
        },
      },
    });
    this.logger.log(`subscribed to ${topic} (group=${groupId})`);
  }
}
