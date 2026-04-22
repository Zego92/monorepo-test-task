import { redisOptionsFromEnv } from '../src/config/redis-options.js';

describe('redisOptionsFromEnv', () => {
  it('reads REDIS_URL and REDIS_KEY_PREFIX from the supplied env', () => {
    expect(
      redisOptionsFromEnv({
        REDIS_URL: 'redis://redis-host:6400',
        REDIS_KEY_PREFIX: 'nt:',
      }),
    ).toEqual({
      url: 'redis://redis-host:6400',
      keyPrefix: 'nt:',
    });
  });

  it('falls back to localhost:6379 and empty prefix when env is empty', () => {
    expect(redisOptionsFromEnv({})).toEqual({
      url: 'redis://localhost:6379',
      keyPrefix: '',
    });
  });

  it('uses process.env by default', () => {
    const original = {
      url: process.env.REDIS_URL,
      prefix: process.env.REDIS_KEY_PREFIX,
    };
    try {
      process.env.REDIS_URL = 'redis://from-process-env:6500';
      process.env.REDIS_KEY_PREFIX = 'proc:';
      expect(redisOptionsFromEnv()).toEqual({
        url: 'redis://from-process-env:6500',
        keyPrefix: 'proc:',
      });
    } finally {
      if (original.url === undefined) delete process.env.REDIS_URL;
      else process.env.REDIS_URL = original.url;
      if (original.prefix === undefined) delete process.env.REDIS_KEY_PREFIX;
      else process.env.REDIS_KEY_PREFIX = original.prefix;
    }
  });
});
