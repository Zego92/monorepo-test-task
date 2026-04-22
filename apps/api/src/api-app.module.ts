import { Logger, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_LOGGER, ListNotificationsUseCase, type AppLogger } from '@nt/application';
import { KafkaModule } from '@nt/infra-kafka';
import { MongoInfraModule } from '@nt/infra-mongo';
import { NotificationsController } from './notifications/notifications.controller.js';
import { LimitsController } from './limits/limits.controller.js';
import { HealthController } from './health/health.controller.js';
import { NotificationsGateway } from './realtime/notifications.gateway.js';
import { NotificationsSubscriber } from './realtime/notifications.subscriber.js';

class NestAppLogger implements AppLogger {
  private readonly logger = new Logger('Api');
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
      clientId: process.env.KAFKA_CLIENT_ID ?? 'nt-api',
      brokers: (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(','),
      withPublisher: false,
    }),
    MongoInfraModule.forRoot({
      uri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/notifications',
    }),
  ],
  controllers: [NotificationsController, LimitsController, HealthController],
  providers: [
    { provide: APP_LOGGER, useClass: NestAppLogger },
    ListNotificationsUseCase,
    NotificationsGateway,
    NotificationsSubscriber,
  ],
})
export class ApiAppModule {}
