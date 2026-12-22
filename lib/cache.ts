// In-memory TTL cache with in-flight dedupe. Per server instance only.
interface Entry {
  expiresAt: number;
  promise: Promise<unknown>;
}

const store = new Map<string, Entry>();

/** Keys carry dates, so without this the map would keep every past day. */
function evictExpired(now: number): void {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
}

export interface CacheOptions<T> {
  /** Shorter ttl applied when isFailure(value) is true. */
  failTtlMs?: number;
  isFailure?: (v: T) => boolean;
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  opts: CacheOptions<T> = {},
): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.promise as Promise<T>;

  evictExpired(Date.now());

  // While in flight the entry never expires; it is re-timed once the value is known.
  const entry: Entry = { expiresAt: Infinity, promise: Promise.resolve() };
  const promise = fn().then(
    v => {
      const failed = opts.isFailure?.(v) ?? false;
      entry.expiresAt = Date.now() + (failed && opts.failTtlMs !== undefined ? opts.failTtlMs : ttlMs);
      return v;
    },
    err => {
      if (store.get(key) === entry) store.delete(key);
      throw err;
    },
  );
  entry.promise = promise;
  store.set(key, entry);
  return promise;
}

export function __cacheSize(): number {
  return store.size;
}

export function __resetCache(): void {
  store.clear();
}
