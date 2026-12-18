'use client';

import { useEffect, useMemo, useReducer } from 'react';
import { groupByBuilding, type BuildingSummary } from '@/lib/map/buildings';
import { GENERIC_ERROR, httpErrorMessage, initialSpotsState, presentSpots, spotsReducer } from '@/lib/map/spotsState';
import { parseSpotsBody } from '@/lib/map/validate';
import type { SpotView } from '@/lib/service';

const POLL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 12_000;

export function spotsUrl(at: string | null): string {
  return at ? `/api/spots?at=${encodeURIComponent(at)}` : '/api/spots';
}

export interface UseSpots {
  views: SpotView[];
  summaries: Map<string, BuildingSummary>;
  at: string | null;
  loading: boolean;
  error: string | null;
}

/** Polls /api/spots. Keeps the last good data when a refresh of the same time fails; never shows another time's data. */
export function useSpots(at: string | null): UseSpots {
  const [state, dispatch] = useReducer(spotsReducer, initialSpotsState);

  useEffect(() => {
    dispatch({ type: 'request', at });
    let current: { ctrl: AbortController; cancelled: boolean } | null = null;
    const load = async () => {
      if (current) {
        current.cancelled = true;
        current.ctrl.abort();
      }
      const req = { ctrl: new AbortController(), cancelled: false };
      current = req;
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        req.ctrl.abort();
      }, REQUEST_TIMEOUT_MS);
      try {
        const res = await fetch(spotsUrl(at), { signal: req.ctrl.signal, cache: 'no-store' });
        if (!res.ok) {
          const body: unknown = await res.json().catch(() => null);
          throw new Error(httpErrorMessage(res.status, body));
        }
        const views = parseSpotsBody(await res.json());
        if (req.cancelled || timedOut) throw new Error('aborted');
        if (!views) throw new Error(GENERIC_ERROR);
        dispatch({ type: 'success', at, views });
      } catch (e) {
        if (req.cancelled) return;
        const message = timedOut ? 'Live data timed out' : e instanceof Error && e.message !== '' && !(e instanceof TypeError) ? e.message : GENERIC_ERROR;
        dispatch({ type: 'failure', at, message });
      } finally {
        clearTimeout(timer);
      }
    };
    void load();
    const interval = setInterval(() => void load(), POLL_MS);
    return () => {
      clearInterval(interval);
      if (current) {
        current.cancelled = true;
        current.ctrl.abort();
      }
    };
  }, [at]);

  const { views, loading, error } = presentSpots(state, at);
  const summaries = useMemo(() => groupByBuilding(views), [views]);
  return { views, summaries, at, loading, error };
}
