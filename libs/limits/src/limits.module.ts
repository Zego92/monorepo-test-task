import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { LIMIT_RULES, type LimitRule } from '@nt/application';
import { ThreeUserDeletionsRule, THREE_DELETIONS_THRESHOLD } from './three-deletions.rule.js';
import { TopSecretReadRule } from './top-secret-read.rule.js';
import {
  TwoUserUpdatedIn1MinuteRule,
  TWO_USER_UPDATES_THRESHOLD,
  TWO_USER_UPDATES_WINDOW_SECONDS,
} from './two-user-updates.rule.js';

export interface LimitsModuleOptions {
  threeDeletionsThreshold?: number;
  twoUserUpdatesWindowSeconds?: number;
  twoUserUpdatesThreshold?: number;
}

@Module({})
export class LimitsModule {
  static register(options: LimitsModuleOptions = {}): DynamicModule {
    const rules: Provider[] = [
      ThreeUserDeletionsRule,
      TopSecretReadRule,
      TwoUserUpdatedIn1MinuteRule,
    ];

    const config: Provider[] = [
      {
        provide: THREE_DELETIONS_THRESHOLD,
        useValue: options.threeDeletionsThreshold ?? 3,
      },
      {
        provide: TWO_USER_UPDATES_WINDOW_SECONDS,
        useValue: options.twoUserUpdatesWindowSeconds ?? 60,
      },
      {
        provide: TWO_USER_UPDATES_THRESHOLD,
        useValue: options.twoUserUpdatesThreshold ?? 2,
      },
    ];

    const aggregate: Provider = {
      provide: LIMIT_RULES,
      useFactory: (...r: LimitRule[]): LimitRule[] => r,
      inject: [ThreeUserDeletionsRule, TopSecretReadRule, TwoUserUpdatedIn1MinuteRule],
    };

    return {
      module: LimitsModule,
      providers: [...config, ...rules, aggregate],
      exports: [LIMIT_RULES],
    };
  }
}
