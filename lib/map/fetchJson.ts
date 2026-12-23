export const TIMEOUT_MS = 12_000;

export type FetchFailure = 'timeout' | 'network' | 'http' | 'data';

export class FetchError extends Error {
  constructor(
    readonly kind: FetchFailure,
    readonly status?: number,
    readonly body?: unknown,
  ) {
    super(kind);
    this.name = 'FetchError';
  }
}

interface Options {
  signal?: AbortSignal;
  timeoutMs?: number;
  cache?: RequestCache;
}

/**
 * GETs JSON and checks it with `parse` (null means unexpected). The timeout covers the body too. Every failure is a
 * FetchError, except an abort through `signal`, which is passed through for the caller to ignore.
 */
export async function fetchJson<T>(url: string, parse: (body: unknown) => T | null, options: Options = {}): Promise<T> {
  const { signal, timeoutMs = TIMEOUT_MS, cache } = options;
  // Not AbortSignal.any or .timeout: older phone browsers lack them.
  const ctrl = new AbortController();
  const abort = () => ctrl.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache });
    if (!res.ok) throw new FetchError('http', res.status, await res.json().catch(() => null));
    const data = parse((await res.json()) as unknown);
    if (data === null) throw new FetchError('data');
    return data;
  } catch (e) {
    if (signal?.aborted) throw e;
    if (timedOut) throw new FetchError('timeout');
    if (e instanceof FetchError) throw e;
    throw new FetchError(e instanceof SyntaxError ? 'data' : 'network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
