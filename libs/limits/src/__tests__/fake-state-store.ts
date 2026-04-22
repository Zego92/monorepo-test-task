import type { ActivityStateStore } from '@nt/application';

export class FakeStateStore implements ActivityStateStore {
  private counters = new Map<string, number>();
  private windows = new Map<string, number[]>();

  async incrementCounter(key: string, _ttlSeconds: number): Promise<number> {
    const next = (this.counters.get(key) ?? 0) + 1;
    this.counters.set(key, next);
    return next;
  }

  async resetCounter(key: string): Promise<void> {
    this.counters.delete(key);
    this.windows.delete(key);
  }

  async incrementAndResetOnThreshold(
    key: string,
    _ttlSeconds: number,
    threshold: number,
  ): Promise<{ value: number; fired: boolean }> {
    const value = (this.counters.get(key) ?? 0) + 1;
    if (value >= threshold) {
      this.counters.delete(key);
      return { value, fired: true };
    }
    this.counters.set(key, value);
    return { value, fired: false };
  }

  async recordInWindow(key: string, timestampMs: number, windowSeconds: number): Promise<number> {
    const cutoff = timestampMs - windowSeconds * 1000;
    const series = (this.windows.get(key) ?? []).filter((t) => t > cutoff);
    series.push(timestampMs);
    this.windows.set(key, series);
    return series.length;
  }
}
