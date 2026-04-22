import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  APP_LOGGER,
  type AppLogger,
  ListNotificationsUseCase,
  ProcessEventUseCase,
  RuleEngine,
} from '@nt/application';
import { KafkaModule } from '@nt/infra-kafka';
import { MongoInfraModule } from '@nt/infra-mongo';
import { RedisInfraModule } from '@nt/infra-redis';
import { LimitsModule } from '@nt/limits';
import { redisOptionsFromEnv } from './config/redis-options.js';
import { EventsConsumer } from './events.consumer.js';

class NestAppLogger implements AppLogger {
  private readonly logger = new Logger('Consumer');
  debug(message: string, meta?: Record<string, unknown>): void {
    this.logger.debug({ message, ...meta });
  }
  info(message: string, meta?: Record<string, unknown>): void {
    this.logger.log({ message, ...meta });
  }
  warn(message: string, meta?: Record<string, unknown>): void {
    this.logger.warn({ message, ...meta });
  }
  error(message: string, meta?: Record<string, unknown>): void {
    this.logger.error({ message, ...meta });
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    KafkaModule.forRoot({
      clientId: process.env.KAFKA_CLIENT_ID ?? 'nt-consumer',
      brokers: (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(','),
      notificationsTopic: process.env.KAFKA_NOTIFICATIONS_TOPIC ?? 'notification.created',
      withPublisher: true,
    }),
    MongoInfraModule.forRoot({
      uri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/notifications',
    }),
    RedisInfraModule.forRoot(redisOptionsFromEnv()),
    LimitsModule.register({
      threeDeletionsThreshold: Number(process.env.LIMIT_USER_DELETIONS_THRESHOLD ?? 3),
      twoUserUpdatesWindowSeconds: Number(process.env.LIMIT_USER_UPDATE_WINDOW_SECONDS ?? 60),
      twoUserUpdatesThreshold: Number(process.env.LIMIT_USER_UPDATE_THRESHOLD ?? 2),
    }),
  ],
  providers: [
    { provide: APP_LOGGER, useClass: NestAppLogger },
    RuleEngine,
    ProcessEventUseCase,
    ListNotificationsUseCase,
    EventsConsumer,
  ],
})
export class ConsumerAppModule {
  constructor(_config: ConfigService) {}
}
