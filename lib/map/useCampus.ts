'use client';

import { useEffect, useState } from 'react';
import { CAMPUS_ERROR, loadCampus } from '@/lib/map/loadCampus';
import type { CampusData } from '@/lib/map/types';

export interface UseCampus {
  campus: CampusData | null;
  /** Why there is no campus map, if it failed to load. */
  error: string | null;
}

/** The campus map data (public/campus.json), fetched once and checked before the scene gets it. */
export function useCampus(): UseCampus {
  const [state, setState] = useState<UseCampus>({ campus: null, error: null });

  useEffect(() => {
    const ctrl = new AbortController();
    loadCampus(ctrl.signal).then(
      campus => {
        if (!ctrl.signal.aborted) setState({ campus, error: null });
      },
      () => {
        if (!ctrl.signal.aborted) setState({ campus: null, error: CAMPUS_ERROR });
      },
    );
    return () => ctrl.abort();
  }, []);

  return state;
}
