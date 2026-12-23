import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FetchError, fetchJson, TIMEOUT_MS } from '@/lib/map/fetchJson';

const same = (b: unknown) => b;
/** A fetch that never answers, rejecting only when its signal aborts. */
const hanging = () =>
  vi.fn((_url: string, init: RequestInit) =>
    new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
  );

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('fetchJson', () => {
  test('returns the parsed body and leaves no timer behind', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ a: 1 })));
    await expect(fetchJson('/x', same)).resolves.toEqual({ a: 1 });
    expect(vi.getTimerCount()).toBe(0);
  });
  test('gives up after the timeout', async () => {
    vi.stubGlobal('fetch', hanging());
    const got = fetchJson('/x', same).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(await got).toMatchObject({ kind: 'timeout' });
    expect(vi.getTimerCount()).toBe(0);
  });
  test("the caller's abort is passed through, not reported as a failure", async () => {
    vi.stubGlobal('fetch', hanging());
    const ctrl = new AbortController();
    const got = fetchJson('/x', same, { signal: ctrl.signal }).catch((e: unknown) => e);
    ctrl.abort();
    const e = await got;
    expect(e).not.toBeInstanceOf(FetchError);
    expect(e).toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  });
  test('an error status carries the status and body', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'no' }, { status: 400 })));
    await expect(fetchJson('/x', same)).rejects.toMatchObject({ kind: 'http', status: 400, body: { error: 'no' } });
  });
  test('unreadable or rejected bodies are a data failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>')));
    await expect(fetchJson('/x', same)).rejects.toMatchObject({ kind: 'data' });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})));
    await expect(fetchJson('/x', () => null)).rejects.toMatchObject({ kind: 'data' });
  });
  test('a failed request is a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(fetchJson('/x', same)).rejects.toMatchObject({ kind: 'network' });
  });
});
