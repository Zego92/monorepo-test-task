import type Redis from 'ioredis';
import { RedisActivityStateStore } from './redis-activity-state.store.js';
import { INCREMENT_AND_RESET_ON_THRESHOLD_LUA } from './lua-scripts.js';

interface MultiMock {
  zremrangebyscore: jest.Mock;
  zadd: jest.Mock;
  zcard: jest.Mock;
  expire: jest.Mock;
  exec: jest.Mock;
}

function buildRedisMock(zcardReply: number = 1): {
  redis: Redis;
  multi: MultiMock;
  zaddMembers: string[];
} {
  const zaddMembers: string[] = [];
  const multi: MultiMock = {
    zremrangebyscore: jest.fn(),
    zadd: jest.fn((_key: string, _score: number, member: string) => {
      zaddMembers.push(member);
      return multi;
    }),
    zcard: jest.fn(),
    expire: jest.fn(),
    exec: jest.fn(),
  };
  multi.zremrangebyscore.mockReturnValue(multi);
  multi.zcard.mockReturnValue(multi);
  multi.expire.mockReturnValue(multi);
  multi.exec.mockResolvedValue([
    [null, 0],
    [null, 1],
    [null, zcardReply],
    [null, 1],
  ]);

  const redis = { multi: jest.fn(() => multi) } as unknown as Redis;
  return { redis, multi, zaddMembers };
}

describe('RedisActivityStateStore.recordInWindow', () => {
  it('produces distinct ZSET members for two calls with identical timestamp even when PRNG is deterministic', async () => {
    const { redis, zaddMembers } = buildRedisMock(1);
    const store = new RedisActivityStateStore(redis);

    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.123456789);
    try {
      await store.recordInWindow('ns:user:1', 1_000, 60);
      await store.recordInWindow('ns:user:1', 1_000, 60);
    } finally {
      randomSpy.mockRestore();
    }

    expect(zaddMembers).toHaveLength(2);
    expect(zaddMembers[0]).not.toEqual(zaddMembers[1]);
  });

  it('prefixes the ZSET member with the event timestamp', async () => {
    const { redis, zaddMembers } = buildRedisMock(1);
    const store = new RedisActivityStateStore(redis);

    await store.recordInWindow('ns:user:1', 1_700_000_000_000, 60);

    expect(zaddMembers[0]?.startsWith('1700000000000:')).toBe(true);
  });
});

interface EvalRedisMock {
  evalsha: jest.Mock;
  eval: jest.Mock;
  script: jest.Mock;
}

function buildEvalRedisMock(): { redis: Redis; mock: EvalRedisMock } {
  const mock: EvalRedisMock = {
    evalsha: jest.fn(),
    eval: jest.fn(),
    script: jest.fn(),
  };
  return { redis: mock as unknown as Redis, mock };
}

describe('RedisActivityStateStore.incrementAndResetOnThreshold', () => {
  it('returns fired=false when value < threshold', async () => {
    const { redis, mock } = buildEvalRedisMock();
    mock.eval.mockResolvedValue([1, 0]);
    const store = new RedisActivityStateStore(redis);

    const result = await store.incrementAndResetOnThreshold(
      'limit:three-deletions:streak:7',
      3600,
      3,
    );

    expect(result).toEqual({ value: 1, fired: false });
    expect(mock.eval).toHaveBeenCalledWith(
      INCREMENT_AND_RESET_ON_THRESHOLD_LUA,
      1,
      'limit:three-deletions:streak:7',
      '3600',
      '3',
    );
  });

  it('returns fired=true when the Lua reply is [n, 1]', async () => {
    const { redis, mock } = buildEvalRedisMock();
    mock.eval.mockResolvedValueOnce([3, 1]);
    const store = new RedisActivityStateStore(redis);

    const result = await store.incrementAndResetOnThreshold('k', 3600, 3);

    expect(result).toEqual({ value: 3, fired: true });
  });

  it('caches the SHA1 from the first EVAL and reuses it via EVALSHA', async () => {
    const { redis, mock } = buildEvalRedisMock();
    mock.eval.mockResolvedValue([1, 0]);
    mock.evalsha.mockResolvedValue([2, 0]);
    const store = new RedisActivityStateStore(redis);

    await store.incrementAndResetOnThreshold('k', 3600, 3);
    await store.incrementAndResetOnThreshold('k', 3600, 3);
    await store.incrementAndResetOnThreshold('k', 3600, 3);

    expect(mock.eval).toHaveBeenCalledTimes(1);
    expect(mock.evalsha).toHaveBeenCalledTimes(2);

    const evalArgs = mock.eval.mock.calls[0];
    expect(evalArgs?.[0]).toBe(INCREMENT_AND_RESET_ON_THRESHOLD_LUA);

    const evalShaArgs = mock.evalsha.mock.calls[0];
    expect(typeof evalShaArgs?.[0]).toBe('string');
    expect((evalShaArgs?.[0] as string).length).toBeGreaterThan(0);
  });

  it('falls back to EVAL on NOSCRIPT error and updates the SHA cache', async () => {
    const { redis, mock } = buildEvalRedisMock();
    mock.eval.mockResolvedValueOnce([1, 0]);

    const store = new RedisActivityStateStore(redis);
    await store.incrementAndResetOnThreshold('k', 3600, 3);
    expect(mock.eval).toHaveBeenCalledTimes(1);

    const cachedSha = mock.evalsha.mock.calls;
    void cachedSha;

    mock.evalsha.mockRejectedValueOnce(new Error('NOSCRIPT No matching script. Please use EVAL.'));
    mock.eval.mockResolvedValueOnce([2, 0]);

    const result = await store.incrementAndResetOnThreshold('k', 3600, 3);

    expect(mock.evalsha).toHaveBeenCalledTimes(1);
    expect(mock.eval).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ value: 2, fired: false });

    mock.evalsha.mockResolvedValueOnce([3, 1]);
    const third = await store.incrementAndResetOnThreshold('k', 3600, 3);
    expect(third).toEqual({ value: 3, fired: true });
    expect(mock.eval).toHaveBeenCalledTimes(2);
    expect(mock.evalsha).toHaveBeenCalledTimes(2);
  });

  it('passes the exact Lua script body to EVAL', async () => {
    const { redis, mock } = buildEvalRedisMock();
    mock.eval.mockResolvedValue([1, 0]);
    const store = new RedisActivityStateStore(redis);

    await store.incrementAndResetOnThreshold('k', 3600, 3);

    const script = mock.eval.mock.calls[0]?.[0] as string;
    expect(script).toContain("redis.call('INCR', KEYS[1])");
    expect(script).toContain("redis.call('EXPIRE', KEYS[1], ARGV[1])");
    expect(script).toContain('tonumber(ARGV[2])');
    expect(script).toContain("redis.call('DEL', KEYS[1])");
  });
});
