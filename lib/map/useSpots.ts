'use client';

import { useEffect, useMemo, useState } from 'react';
import { groupByBuilding, type BuildingSummary } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';

const POLL_MS = 60_000;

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
    let ctrl: AbortController | null = null;
    const load = async () => {
      ctrl?.abort();
      const c = new AbortController();
      ctrl = c;
      try {
        const res = await fetch(spotsUrl(at), { signal: c.signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { spots: SpotView[] };
        setViews(body.spots);
        setError(null);
      } catch (e) {
        if (c.signal.aborted) return;
        setError(e instanceof Error ? e.message : 'Request failed');
      } finally {
        if (!c.signal.aborted) setSettled({ at });
      }
    };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    return () => {
      clearInterval(timer);
      ctrl?.abort();
    };
  }, [at]);

  const summaries = useMemo(() => groupByBuilding(views), [views]);
  const loading = settled === null || settled.at !== at;
  return { views, summaries, at, loading, error };
}
