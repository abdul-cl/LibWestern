'use client';

import { useEffect, useState } from 'react';
import type { CampusData } from '@/lib/map/types';
import { isCampusData } from '@/lib/map/validate';

export interface UseCampus {
  campus: CampusData | null;
  /** Why there is no campus map, if it failed to load. */
  error: string | null;
}

/** The campus map data (public/campus.json), fetched once and checked before the scene gets it. */
export function useCampus(): UseCampus {
  const [campus, setCampus] = useState<CampusData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/campus.json', { signal: ctrl.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<unknown>;
      })
      .then(body => {
        if (ctrl.signal.aborted) return;
        if (!isCampusData(body)) throw new Error('Unexpected campus data');
        setCampus(body);
      })
      .catch(e => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'Failed to load');
      });
    return () => ctrl.abort();
  }, []);

  return { campus, error };
}
