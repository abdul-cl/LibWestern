import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import { __resetCache, cached } from '@/lib/cache';

describe('cached', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __resetCache();
  });
  afterEach(() => vi.useRealTimers());

  test('second call within ttl does not invoke fn, and refetches after ttl', async () => {
    const fn = vi.fn(async () => 'v');
    expect(await cached('k', 1000, fn)).toBe('v');
    expect(await cached('k', 1000, fn)).toBe('v');
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1001);
    await cached('k', 1000, fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('concurrent calls share one promise', async () => {
    const fn = vi.fn(async () => 'v');
    const [a, b] = await Promise.all([cached('k', 1000, fn), cached('k', 1000, fn)]);
    expect([a, b]).toEqual(['v', 'v']);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('failures expire after failTtlMs, successes keep the full ttl', async () => {
    const fn = vi.fn(async () => null as string | null);
    const opts = { failTtlMs: 100, isFailure: (v: string | null) => v === null };
    await cached('k', 10_000, fn, opts);
    vi.advanceTimersByTime(50);
    await cached('k', 10_000, fn, opts);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60);
    await cached('k', 10_000, fn, opts);
    expect(fn).toHaveBeenCalledTimes(2);

    const good = vi.fn(async () => 'ok' as string | null);
    await cached('g', 10_000, good, opts);
    vi.advanceTimersByTime(5000);
    await cached('g', 10_000, good, opts);
    expect(good).toHaveBeenCalledTimes(1);
  });

  test('a rejected fn is not cached and clears the in-flight entry', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce('v');
    await expect(cached('k', 1000, fn)).rejects.toThrow('x');
    expect(await cached('k', 1000, fn)).toBe('v');
  });

  test('keys are independent', async () => {
    const fn = vi.fn(async () => 'v');
    await cached('a', 1000, fn);
    await cached('b', 1000, fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
