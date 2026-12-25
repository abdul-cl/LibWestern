'use client';

import { useEffect, useState } from 'react';
import { FetchError, type FetchFailure, fetchJson } from '@/lib/map/fetchJson';

const TIMEOUT_MS = 10_000;
// Each follows a caller's "Couldn't load …." sentence.
const REASONS: Record<FetchFailure, string> = {
  timeout: 'It took too long.',
  network: 'Check your connection.',
  http: 'The server had a problem.',
  data: 'The server sent something unexpected.',
};
const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; data: unknown }>();

export type Lazy<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string; httpStatus?: number; retry(): void };

/** The cached value for a url, if it is still fresh. */
function fresh<T>(url: string): T | undefined {
  const hit = cache.get(url);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_MS) {
    cache.delete(url);
    return undefined;
  }
  return hit.data as T;
}

type Settled<T> = { key: string } & ({ data: T } | { message: string; httpStatus?: number });

/**
 * Fetches `url` once it is not null (e.g. when a section is first opened), with a 10 s timeout, a one-minute cache
 * per url and a retry. A response that arrives after the url changed or the component left is ignored.
 * `parse` must be a stable function; it returns null for an unexpected body.
 */
export function useLazy<T>(url: string | null, parse: (body: unknown) => T | null): Lazy<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const key = url === null ? null : `${url}#${attempt}`;
  const cached = url === null ? undefined : fresh<T>(url);

  useEffect(() => {
    if (url === null || key === null || fresh<T>(url) !== undefined) return;
    const ctrl = new AbortController();
    fetchJson(url, parse, { signal: ctrl.signal, timeoutMs: TIMEOUT_MS }).then(
      data => {
        if (ctrl.signal.aborted) return;
        cache.set(url, { at: Date.now(), data });
        setSettled({ key, data });
      },
      (e: unknown) => {
        if (ctrl.signal.aborted) return; // superseded or unmounted
        const failure = e instanceof FetchError ? e : new FetchError('network');
        setSettled({ key, message: REASONS[failure.kind], httpStatus: failure.status });
      },
    );
    return () => ctrl.abort();
  }, [url, key, parse]);

  if (url === null) return { status: 'idle' };
  if (cached !== undefined) return { status: 'ready', data: cached };
  if (settled === null || settled.key !== key) return { status: 'loading' };
  if ('data' in settled) return { status: 'ready', data: settled.data };
  return { status: 'error', message: settled.message, httpStatus: settled.httpStatus, retry: () => setAttempt(n => n + 1) };
}
