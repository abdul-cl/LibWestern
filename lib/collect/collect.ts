import { BUILDINGS } from '@/data/buildings';
import { HOLIDAYS } from '@/data/calendar';
import type { SnapshotStore } from '@/db/store';
import { bookedRatio, fetchGridUncached, type GridResult } from '@/lib/libcal/grid';
import { phaseAt } from '@/lib/phase';
import { dayTypeOf, fromTorontoLocal, torontoParts } from '@/lib/time';
import { diffSlots } from './diff';

export interface CollectDeps {
  now: () => Date;
  /** Pass an uncached fetcher: the collector must see current data. */
  fetchGrid: (lid: number, date: string) => Promise<GridResult>;
}

export const defaultCollectDeps: CollectDeps = {
  now: () => new Date(),
  fetchGrid: fetchGridUncached,
};

export interface CollectResult {
  lid: number;
  changes: number;
  ok: boolean;
  reason?: string;
}

function failed(lid: number, reason: string): CollectResult {
  console.error(`[collect] lid ${lid} failed: ${reason}`);
  return { lid, changes: 0, ok: false, reason };
}

async function collectLid(store: SnapshotStore, deps: CollectDeps, lid: number, capturedAt: Date): Promise<CollectResult> {
  const parts = torontoParts(capturedAt);
  const grid = await deps.fetchGrid(lid, parts.dateISO);
  if (!grid.ok) return failed(lid, grid.reason);

  const sinceISO = fromTorontoLocal(`${parts.dateISO} 00:00`).toISOString();
  const prev = await store.lastStatuses(lid, sinceISO);
  const changes = diffSlots(prev, grid.slots, lid, capturedAt);
  await store.insertChanges(changes);

  const total = grid.slots.length;
  const booked = grid.slots.filter(s => s.booked).length;
  await store.insertSummary({
    capturedAt,
    lid,
    bookedRatioNext2h: bookedRatio(grid.slots, capturedAt, 120),
    bookedRatioToday: total === 0 ? null : booked / total,
    phase: phaseAt(parts.dateISO),
    dayType: dayTypeOf(parts, HOLIDAYS),
    halfHour: parts.halfHour,
  });
  return { lid, changes: changes.length, ok: true };
}

/** One pass over every building with a booking grid. One failing lid never stops the others. */
export async function collect(store: SnapshotStore, deps: CollectDeps): Promise<CollectResult[]> {
  const capturedAt = deps.now();
  const lids = BUILDINGS.flatMap(b => (b.spacesLid === undefined ? [] : [b.spacesLid]));
  const results: CollectResult[] = [];
  for (const lid of lids) {
    try {
      results.push(await collectLid(store, deps, lid, capturedAt));
    } catch (e) {
      results.push(failed(lid, e instanceof Error ? e.message : String(e)));
    }
  }
  return results;
}
