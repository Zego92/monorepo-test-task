export interface ActivityStateStore {
  incrementCounter(key: string, ttlSeconds: number): Promise<number>;

  resetCounter(key: string): Promise<void>;

  incrementAndResetOnThreshold(
    key: string,
    ttlSeconds: number,
    threshold: number,
  ): Promise<{ value: number; fired: boolean }>;

  recordInWindow(key: string, timestampMs: number, windowSeconds: number): Promise<number>;
}

export const ACTIVITY_STATE_STORE = Symbol('ACTIVITY_STATE_STORE');
