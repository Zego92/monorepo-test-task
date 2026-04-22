import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ActivityStateStore } from '@nt/application';
import type Redis from 'ioredis';
import { INCREMENT_AND_RESET_ON_THRESHOLD_LUA } from './lua-scripts.js';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

@Injectable()
export class RedisActivityStateStore implements ActivityStateStore, OnModuleDestroy {
  private incrementAndResetLuaSha: string | null = null;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async incrementCounter(key: string, ttlSeconds: number): Promise<number> {
    const [incrResult] = (await this.redis.multi().incr(key).expire(key, ttlSeconds).exec()) as [
      [Error | null, number],
      [Error | null, number],
    ];
    if (incrResult[0]) throw incrResult[0];
    return incrResult[1];
  }

  async resetCounter(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async incrementAndResetOnThreshold(
    key: string,
    ttlSeconds: number,
    threshold: number,
  ): Promise<{ value: number; fired: boolean }> {
    const args = [String(ttlSeconds), String(threshold)];

    let reply: unknown;
    if (this.incrementAndResetLuaSha) {
      try {
        reply = await this.redis.evalsha(this.incrementAndResetLuaSha, 1, key, ...args);
      } catch (err) {
        if (!isNoScriptError(err)) throw err;
        reply = await this.evalAndCacheSha(key, args);
      }
    } else {
      reply = await this.evalAndCacheSha(key, args);
    }

    const tuple = reply as [number, number];
    return { value: Number(tuple[0]), fired: tuple[1] === 1 };
  }

  async recordInWindow(key: string, timestampMs: number, windowSeconds: number): Promise<number> {
    const cutoff = timestampMs - windowSeconds * 1000;
    const member = `${timestampMs}:${randomUUID()}`;

    const results = (await this.redis
      .multi()
      .zremrangebyscore(key, 0, cutoff)
      .zadd(key, timestampMs, member)
      .zcard(key)
      .expire(key, windowSeconds * 2)
      .exec()) as Array<[Error | null, unknown]>;

    const zcardReply = results[2];
    if (!zcardReply || zcardReply[0]) throw zcardReply?.[0] ?? new Error('ZCARD failed');
    return Number(zcardReply[1]);
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }

  private async evalAndCacheSha(key: string, args: string[]): Promise<unknown> {
    const reply = await this.redis.eval(INCREMENT_AND_RESET_ON_THRESHOLD_LUA, 1, key, ...args);
    this.incrementAndResetLuaSha = createHash('sha1')
      .update(INCREMENT_AND_RESET_ON_THRESHOLD_LUA)
      .digest('hex');
    return reply;
  }
}

function isNoScriptError(err: unknown): boolean {
  if (!err) return false;
  const message = err instanceof Error ? err.message : String(err);
  return message.includes('NOSCRIPT');
}
