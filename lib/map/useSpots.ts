'use client';

import { useEffect, useMemo, useReducer } from 'react';
import type { Me } from '@/lib/access';
import { groupByBuilding, type BuildingSummary } from '@/lib/map/buildings';
import { FetchError, fetchJson } from '@/lib/map/fetchJson';
import { GENERIC_ERROR, httpErrorMessage, initialSpotsState, presentSpots, spotsReducer } from '@/lib/map/spotsState';
import { parseSpotsBody } from '@/lib/map/validate';

const POLL_MS = 60_000;

export function spotsUrl(at: string | null): string {
  return at ? `/api/spots?at=${encodeURIComponent(at)}` : '/api/spots';
}

export interface UseSpots {
  summaries: Map<string, BuildingSummary>;
  /** The time the summaries are for. It lags behind the picked one while that one's estimates load. */
  viewsAt: string | null;
  loading: boolean;
  error: string | null;
  /** The summaries are still for the previously picked time; show them as loading. */
  stale: boolean;
}

interface Visibility {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/** Runs `run` now and every `ms`, pausing while the page is hidden and running again on return. Returns a stop. */
export function startPolling(run: () => void, ms: number, doc: Visibility): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const pause = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const resume = () => {
    timer ??= setInterval(run, ms);
  };
  const onChange = () => {
    if (doc.hidden) {
      pause();
      return;
    }
    run();
    resume();
  };
  run();
  if (!doc.hidden) resume();
  doc.addEventListener('visibilitychange', onChange);
  return () => {
    pause();
    doc.removeEventListener('visibilitychange', onChange);
  };
}

/** Polls /api/spots, and sums up each building as it is for `me`. Keeps the last good data when a refresh of the same time fails. */
export function useSpots(at: string | null, me?: Me): UseSpots {
  const [state, dispatch] = useReducer(spotsReducer, initialSpotsState);

  useEffect(() => {
    dispatch({ type: 'request', at });
    let current: AbortController | null = null;
    const load = async () => {
      current?.abort();
      const ctrl = new AbortController();
      current = ctrl;
      try {
        const views = await fetchJson(spotsUrl(at), parseSpotsBody, { signal: ctrl.signal, cache: 'no-store' });
        if (!ctrl.signal.aborted) dispatch({ type: 'success', at, views });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        const message = e instanceof FetchError && e.status !== undefined ? httpErrorMessage(e.status, e.body) : GENERIC_ERROR;
        dispatch({ type: 'failure', at, message });
      }
    };
    const stop = startPolling(() => void load(), POLL_MS, document);
    return () => {
      stop();
      current?.abort();
    };
  }, [at]);

  const { views, viewsAt, loading, error, stale } = presentSpots(state, at);
  const summaries = useMemo(() => groupByBuilding(views, me), [views, me]);
  return { summaries, viewsAt, loading, error, stale };
}
