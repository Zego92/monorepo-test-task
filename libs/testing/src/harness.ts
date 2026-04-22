import { KafkaContainer, type StartedKafkaContainer } from '@testcontainers/kafka';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import { Test, type TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { APP_LOGGER, type AppLogger, ProcessEventUseCase, RuleEngine } from '@nt/application';
import { KafkaModule } from '@nt/infra-kafka';
import { MongoInfraModule } from '@nt/infra-mongo';
import { RedisInfraModule } from '@nt/infra-redis';
import { LimitsModule } from '@nt/limits';

export interface IntegrationHarness {
  kafka: StartedKafkaContainer;
  mongo: StartedMongoDBContainer;
  redis: StartedRedisContainer;
  app: TestingModule;
  brokers: string;
  mongoUri: string;
  redisUrl: string;
  close: () => Promise<void>;
}

class SilentLogger implements AppLogger {
  private readonly logger = new Logger('Integration');
  debug(): void {}
  info(m: string, meta?: Record<string, unknown>) {
    this.logger.log({ m, ...meta });
  }
  warn(m: string, meta?: Record<string, unknown>) {
    this.logger.warn({ m, ...meta });
  }
  error(m: string, meta?: Record<string, unknown>) {
    this.logger.error({ m, ...meta });
  }
}

export async function startHarness(): Promise<IntegrationHarness> {
  const [kafka, mongo, redis] = await Promise.all([
    new KafkaContainer('confluentinc/cp-kafka:7.6.0').withExposedPorts(9093).start(),
    new MongoDBContainer('mongo:7').start(),
    new RedisContainer('redis:7-alpine').start(),
  ]);

  const brokers = `${kafka.getHost()}:${kafka.getMappedPort(9093)}`;
  const mongoUri = `${mongo.getConnectionString()}?directConnection=true`;
  const redisUrl = `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`;

  const moduleRef = await Test.createTestingModule({
    imports: [
      KafkaModule.forRoot({
        clientId: 'nt-test',
        brokers: brokers.split(','),
        withPublisher: true,
      }),
      MongoInfraModule.forRoot({ uri: mongoUri }),
      RedisInfraModule.forRoot({ url: redisUrl, keyPrefix: `it:${Date.now()}:` }),
      LimitsModule.register({
        threeDeletionsThreshold: 3,
        twoUserUpdatesWindowSeconds: 60,
        twoUserUpdatesThreshold: 2,
      }),
    ],
    providers: [{ provide: APP_LOGGER, useClass: SilentLogger }, RuleEngine, ProcessEventUseCase],
  }).compile();

  await moduleRef.init();

  return {
    kafka,
    mongo,
    redis,
    app: moduleRef,
    brokers,
    mongoUri,
    redisUrl,
    close: async () => {
      await moduleRef.close();
      await Promise.all([kafka.stop(), mongo.stop(), redis.stop()]);
    },
  };
}
