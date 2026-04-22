import { Inject, Injectable } from '@nestjs/common';
import { type SystemEventEntity } from '@nt/domain';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../ports/notification-repository.port.js';
import {
  NOTIFICATION_PUBLISHER,
  type NotificationPublisher,
} from '../ports/notification-publisher.port.js';
import { APP_LOGGER, type AppLogger } from '../ports/logger.port.js';
import { RuleEngine } from '../rule-engine.js';

@Injectable()
export class ProcessEventUseCase {
  constructor(
    private readonly ruleEngine: RuleEngine,
    @Inject(NOTIFICATION_REPOSITORY) private readonly repo: NotificationRepository,
    @Inject(NOTIFICATION_PUBLISHER) private readonly publisher: NotificationPublisher,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async execute(event: SystemEventEntity): Promise<void> {
    const triggered = await this.ruleEngine.evaluate(event);
    if (triggered.length === 0) return;

    for (const candidate of triggered) {
      const saved = await this.repo.insert(candidate);
      if (!saved) {
        this.logger.debug('notification already persisted (dedup)', {
          hash: candidate.triggerEventHash,
          limit: candidate.limit,
        });
        continue;
      }

      try {
        await this.publisher.publish(saved);
      } catch (error) {
        this.logger.error('failed to publish notification', {
          id: saved.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      this.logger.info('notification triggered', {
        id: saved.id,
        limit: saved.limit,
        userId: saved.userId,
      });
    }
  }
}
