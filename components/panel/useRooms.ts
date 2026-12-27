'use client';

import type { BuildingSummary } from '@/lib/map/buildings';
import { roomsDate } from '@/lib/map/panel';
import { roomTimesAt } from '@/lib/map/rooms';
import { viewedAt } from '@/lib/map/time';
import type { Lazy } from '@/lib/map/useLazy';
import { parseRooms } from '@/lib/map/validate';
import { useMinute } from './useMinute';
import { useSectionData } from './useSectionData';

export type RoomsAnswer = NonNullable<ReturnType<typeof parseRooms>>;

export interface Rooms {
  /** The library has rooms to book. */
  any: boolean;
  /** The moment looked at. */
  when: Date;
  /** Whether room times are listed for then. */
  times: ReturnType<typeof roomTimesAt>;
  res: Lazy<RoomsAnswer>;
}

/** The bookable study rooms of a library on the day looked at, asked for again every minute. Undefined: of none. */
export function useRooms(summary: BuildingSummary | undefined, at: string | null): Rooms {
  const now = new Date(useMinute());
  const when = viewedAt(at, now);
  const times = roomTimesAt(when, now);
  const lid = summary?.views.find(v => v.spot.kind === 'bookable-room')?.spot.libcal?.lid;
  const url = lid !== undefined && times === 'known' ? `/api/rooms?lid=${lid}&date=${roomsDate(at, now)}` : null;
  const res = useSectionData(url, parseRooms, true);
  return { any: lid !== undefined, when, times, res };
}
