import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { Producer } from 'kafkajs';
import { KafkaClientService } from './kafka-client.service.js';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private producer: Producer | null = null;

  constructor(private readonly client: KafkaClientService) {}

  async onModuleInit(): Promise<void> {
    this.producer = this.client.createProducer();
    await this.producer.connect();
    this.logger.log('producer connected');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.producer) {
      await this.producer.disconnect();
      this.logger.log('producer disconnected');
    }
  }

  async send(topic: string, key: string | null, value: unknown): Promise<void> {
    if (!this.producer) throw new Error('KafkaProducerService not initialized');
    await this.producer.send({
      topic,
      messages: [
        {
          key: key ?? null,
          value: JSON.stringify(value),
          timestamp: Date.now().toString(),
        },
      ],
    });
  }
}
