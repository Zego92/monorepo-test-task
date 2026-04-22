import { Global, Module, type DynamicModule } from '@nestjs/common';
import { ACTIVITY_STATE_STORE } from '@nt/application';
import Redis from 'ioredis';
import { REDIS_CLIENT, RedisActivityStateStore } from './redis-activity-state.store.js';

export interface RedisModuleOptions {
  url: string;
  keyPrefix?: string;
}

@Global()
@Module({})
export class RedisInfraModule {
  static forRoot(options: RedisModuleOptions): DynamicModule {
    return {
      module: RedisInfraModule,
      providers: [
        {
          provide: REDIS_CLIENT,
          useFactory: () => new Redis(options.url, { keyPrefix: options.keyPrefix }),
        },
        RedisActivityStateStore,
        { provide: ACTIVITY_STATE_STORE, useExisting: RedisActivityStateStore },
      ],
      exports: [REDIS_CLIENT, ACTIVITY_STATE_STORE, RedisActivityStateStore],
    };
  }
}
