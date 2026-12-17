'use client';

import { useEffect, useMemo, useState } from 'react';
import { groupByBuilding, type BuildingSummary } from '@/lib/map/buildings';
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

/** Polls /api/spots. Keeps the last good data when a refresh fails. */
export function useSpots(at: string | null): UseSpots {
  const [views, setViews] = useState<SpotView[]>([]);
  const [settled, setSettled] = useState<{ at: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const spots = parseSpotsBody(await res.json());
        if (req.cancelled || timedOut) throw new Error('aborted');
        if (!spots) throw new Error('Unexpected response');
        setViews(spots);
        setError(null);
      } catch (e) {
        if (req.cancelled) return;
        setError(timedOut ? 'Live data timed out' : e instanceof Error ? e.message : 'Request failed');
      } finally {
        clearTimeout(timer);
        if (!req.cancelled) setSettled({ at });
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

  const summaries = useMemo(() => groupByBuilding(views), [views]);
  const loading = settled === null || settled.at !== at;
  return { views, summaries, at, loading, error };
}
