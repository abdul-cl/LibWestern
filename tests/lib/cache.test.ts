import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import { __cacheSize, __resetCache, cached } from '@/lib/cache';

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

  test('a failure ttl runs from when the value arrives, and ends exactly on time', async () => {
    const fn = vi.fn(() => new Promise<null>(resolve => setTimeout(() => resolve(null), 500)));
    const opts = { failTtlMs: 100, isFailure: (v: null) => v === null };
    const first = cached('k', 10_000, fn, opts);
    await vi.advanceTimersByTimeAsync(500);
    await first;
    vi.advanceTimersByTime(99);
    await cached('k', 10_000, fn, opts);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    const again = cached('k', 10_000, fn, opts);
    await vi.advanceTimersByTimeAsync(500);
    await again;
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('expired entries are evicted when another key is fetched', async () => {
    await cached('a', 1000, async () => 1);
    await cached('b', 5000, async () => 2);
    vi.advanceTimersByTime(2000);
    await cached('c', 1000, async () => 3);
    expect(__cacheSize()).toBe(2);
  });

  test('keys are independent', async () => {
    const fn = vi.fn(async () => 'v');
    await cached('a', 1000, fn);
    await cached('b', 1000, fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
