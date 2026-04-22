import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Consumer, EachBatchPayload, KafkaMessage } from 'kafkajs';
import { KafkaClientService } from './kafka-client.service.js';
import { PoisonPillError } from './poison-pill.error.js';

export interface BatchHandler {
  handle(message: KafkaMessage): Promise<void>;
  onPoisonPill?(message: KafkaMessage, reason: string): Promise<void> | void;
}

export interface SubscribeOptions {
  topic: string;
  groupId: string;
  handler: BatchHandler;
  fromBeginning?: boolean;
}

@Injectable()
export class KafkaConsumerService implements OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly consumers: Consumer[] = [];

  constructor(private readonly client: KafkaClientService) {}

  async subscribe(opts: SubscribeOptions): Promise<void> {
    const consumer = this.client.createConsumer(opts.groupId);
    await consumer.connect();
    await consumer.subscribe({ topic: opts.topic, fromBeginning: opts.fromBeginning ?? false });
    this.consumers.push(consumer);

    await consumer.run({
      autoCommit: false,
      eachBatchAutoResolve: false,
      partitionsConsumedConcurrently: 3,
      eachBatch: async (payload: EachBatchPayload) => {
        const { batch, resolveOffset, heartbeat, commitOffsetsIfNecessary, isRunning, isStale } =
          payload;

        for (const message of batch.messages) {
          if (!isRunning() || isStale()) break;

          try {
            await opts.handler.handle(message);
          } catch (error) {
            if (error instanceof PoisonPillError) {
              const reason = error.message;
              this.logger.warn(`poison pill at offset ${message.offset}: ${reason}`);
              try {
                await opts.handler.onPoisonPill?.(message, reason);
              } catch (dlqError) {
                this.logger.error(
                  `DLQ handler failed at offset ${message.offset}: ${dlqError instanceof Error ? dlqError.message : String(dlqError)}`,
                );
                throw dlqError;
              }
              resolveOffset(message.offset);
              await commitOffsetsIfNecessary();
              await heartbeat();
              continue;
            }

            const reason = error instanceof Error ? error.message : String(error);
            this.logger.error(`retriable error at offset ${message.offset}: ${reason}`);
            throw error;
          }

          resolveOffset(message.offset);
          await commitOffsetsIfNecessary();
          await heartbeat();
        }
      },
    });

    this.logger.log(`subscribed to ${opts.topic} (group=${opts.groupId})`);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(
      this.consumers.map(async (consumer) => {
        try {
          await Promise.race([
            consumer.stop(),
            new Promise<void>((_, reject) => {
              const timer = setTimeout(() => reject(new Error('stop timeout')), 5_000);
              timer.unref();
            }),
          ]);
        } catch (err) {
          this.logger.warn(
            `consumer.stop failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
        await consumer.disconnect().catch(() => undefined);
      }),
    );
    this.consumers.length = 0;
  }
}
