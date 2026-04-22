import { Global, Module, type DynamicModule } from '@nestjs/common';
import { NOTIFICATION_PUBLISHER } from '@nt/application';
import { KafkaClientService } from './kafka-client.service.js';
import { KafkaConsumerService } from './kafka-consumer.service.js';
import { KafkaProducerService } from './kafka-producer.service.js';
import {
  KAFKA_NOTIFICATIONS_TOPIC,
  KafkaNotificationPublisher,
} from './kafka-notification-publisher.js';
import { KAFKA_OPTIONS, type KafkaModuleOptions } from './tokens.js';

export interface KafkaModuleRootOptions extends KafkaModuleOptions {
  notificationsTopic?: string;
  withPublisher?: boolean;
}

@Global()
@Module({})
export class KafkaModule {
  static forRoot(options: KafkaModuleRootOptions): DynamicModule {
    const baseProviders = [
      { provide: KAFKA_OPTIONS, useValue: options },
      KafkaClientService,
      KafkaConsumerService,
    ];

    const publisherProviders = options.withPublisher
      ? [
          KafkaProducerService,
          {
            provide: KAFKA_NOTIFICATIONS_TOPIC,
            useValue: options.notificationsTopic ?? 'notification.created',
          },
          {
            provide: NOTIFICATION_PUBLISHER,
            useClass: KafkaNotificationPublisher,
          },
          KafkaNotificationPublisher,
        ]
      : [];

    return {
      module: KafkaModule,
      providers: [...baseProviders, ...publisherProviders],
      exports: [
        KafkaClientService,
        KafkaConsumerService,
        ...(options.withPublisher ? [KafkaProducerService, NOTIFICATION_PUBLISHER] : []),
      ],
    };
  }
}
