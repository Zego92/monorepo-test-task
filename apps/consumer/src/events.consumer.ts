import { Injectable, Logger } from '@nestjs/common';
import { ProcessEventUseCase } from '@nt/application';
import { SystemEventEntity } from '@nt/domain';
import { KafkaConsumerService, KafkaProducerService, PoisonPillError } from '@nt/infra-kafka';
import type { KafkaMessage } from 'kafkajs';

@Injectable()
export class EventsConsumer {
  private readonly logger = new Logger(EventsConsumer.name);
  private readonly topic = process.env.KAFKA_EVENTS_TOPIC ?? 'test.events.system';
  private readonly groupId = process.env.KAFKA_CONSUMER_GROUP ?? 'nt-consumer-group';
  private readonly dlqTopic = process.env.KAFKA_DLQ_TOPIC ?? 'test.events.system.dlq';

  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly producer: KafkaProducerService,
    private readonly processEvent: ProcessEventUseCase,
  ) {}

  async start(): Promise<void> {
    await this.consumer.subscribe({
      topic: this.topic,
      groupId: this.groupId,
      handler: {
        handle: async (message: KafkaMessage) => {
          const raw = message.value?.toString('utf8');
          if (!raw) throw new PoisonPillError('empty message value');

          let parsed: unknown;
          try {
            parsed = JSON.parse(raw);
          } catch (err) {
            const cause = err as Error;
            throw new PoisonPillError(`invalid JSON: ${cause.message}`, cause);
          }

          let event: SystemEventEntity;
          try {
            event = SystemEventEntity.fromUnknown(parsed);
          } catch (err) {
            const cause = err as Error;
            throw new PoisonPillError(`schema violation: ${cause.message}`, cause);
          }

          await this.processEvent.execute(event);
        },
        onPoisonPill: async (message, reason) => {
          await this.producer.send(this.dlqTopic, message.key?.toString('utf8') ?? null, {
            originalValue: message.value?.toString('utf8') ?? null,
            offset: message.offset,
            timestamp: message.timestamp,
            reason,
          });
        },
      },
    });
    this.logger.log(`events consumer started on topic=${this.topic}`);
  }
}
