'use client';

import { useEffect, useState } from 'react';
import { FLOOR_PLANS } from '@/data/floors';
import type { BuildingPlans } from '@/lib/floors/types';

export type Plans = { status: 'loading' } | { status: 'ready'; data: BuildingPlans } | { status: 'error'; retry(): void };

const loaded = new Map<string, BuildingPlans>();

/** A building's floor plans (null: of none), fetched once and kept for the rest of the visit. */
export function usePlans(buildingId: string | null): Plans {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; failed: boolean } | null>(null);
  const key = `${buildingId}#${attempt}`;
  useEffect(() => {
    if (buildingId === null || loaded.has(buildingId) || !FLOOR_PLANS[buildingId]) return;
    let wanted = true;
    FLOOR_PLANS[buildingId]().then(
      plans => {
        loaded.set(buildingId, plans);
        if (wanted) setSettled({ key, failed: false });
      },
      () => {
        if (wanted) setSettled({ key, failed: true });
      },
    );
    return () => {
      wanted = false;
    };
  }, [buildingId, key]);

  const data = buildingId === null ? undefined : loaded.get(buildingId);
  if (data) return { status: 'ready', data };
  return settled?.key === key && settled.failed ? { status: 'error', retry: () => setAttempt(n => n + 1) } : { status: 'loading' };
}
