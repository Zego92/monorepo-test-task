export interface RedisOptionsFromEnv {
  url: string;
  keyPrefix: string;
}

export function redisOptionsFromEnv(env: NodeJS.ProcessEnv = process.env): RedisOptionsFromEnv {
  return {
    url: env.REDIS_URL ?? 'redis://localhost:6379',
    keyPrefix: env.REDIS_KEY_PREFIX ?? '',
  };
}
