import { Inject, Injectable, Logger } from '@nestjs/common';
import { Kafka, logLevel, type Consumer, type Producer, Partitioners } from 'kafkajs';
import { KAFKA_OPTIONS, type KafkaModuleOptions } from './tokens.js';

@Injectable()
export class KafkaClientService {
  private readonly logger = new Logger(KafkaClientService.name);
  readonly kafka: Kafka;

  constructor(@Inject(KAFKA_OPTIONS) options: KafkaModuleOptions) {
    this.kafka = new Kafka({
      clientId: options.clientId,
      brokers: options.brokers,
      ssl: options.ssl ?? false,
      retry: { retries: 8 },
      logLevel: logLevel.NOTHING,
    });
    this.logger.log(`Kafka configured: brokers=${options.brokers.join(',')}`);
  }

  createProducer(): Producer {
    return this.kafka.producer({
      allowAutoTopicCreation: true,
      createPartitioner: Partitioners.DefaultPartitioner,
      idempotent: true,
      maxInFlightRequests: 5,
      retry: { retries: 8 },
    });
  }

  createConsumer(groupId: string): Consumer {
    return this.kafka.consumer({
      groupId,
      allowAutoTopicCreation: true,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }
}
