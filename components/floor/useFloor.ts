'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FloorScene } from '@/components/map/floor/scene';
import { type Rooms, useRooms } from '@/components/panel/useRooms';
import type { Me } from '@/lib/access';
import { closedOn, type FloorNow, floorNow, limitsOn, roomsOn, takenOn } from '@/lib/floors/now';
import type { FreeArea } from '@/lib/floors/view';
import type { BuildingSummary, FloorSummary } from '@/lib/map/buildings';
import { viewedAt } from '@/lib/map/time';
import { torontoParts } from '@/lib/time';
import { createFloorFocus, type FloorFocus } from './focus';
import { type Plans, usePlans } from './usePlans';

interface Options {
  /** The open place, and the same if it is pinned: only then can its floors open. */
  openId: string | null;
  pinnedId: string | null;
  summaries: ReadonlyMap<string, BuildingSummary>;
  /** The time the summaries are for; it lags behind `at` while a newly picked time loads. */
  viewsAt: string | null;
  at: string | null;
  /** Who is looking. */
  me?: Me;
  /** The part of the map nothing lies over, measured when asked. Always the same function. */
  free(): FreeArea;
}

/** What a building's list of floors needs to open them. */
export interface FloorDoors {
  /** Which one is pointed at, in the list or on the building itself. */
  focus: FloorFocus;
  open(floor: string): void;
}

/** The open floor, for the panel or the sheet that goes with its plan. */
export interface FloorView {
  building: BuildingSummary;
  floor: FloorSummary;
  plans: Plans;
  /** Null until the plan is there. */
  now: FloorNow | null;
  rooms: Rooms;
}

export interface FloorUse {
  /** Null when no floor is open. */
  view: FloorView | null;
  /** The open floor as the scene shows it. Null until its plan is there. */
  scene: FloorScene | null;
  /** What is pointed at and picked on the open floor, and which floor of the open building is pointed at. */
  focus: FloorFocus;
  floors: FloorFocus;
  /** Opens a floor of the place that is pinned, or about to be. */
  show(buildingId: string, floor: string): void;
  close(): void;
}

/** Seats fill within the hour, too, but not so fast that the plan has to change its colours every minute. */
const HOUR_STEP = 0.25;

/** Which floor of the open place is open, and what there is to see on it at the time looked at. */
export function useFloor({ openId, pinnedId, summaries, viewsAt, at, me, free }: Options): FloorUse {
  const [open, setOpen] = useState<{ buildingId: string; floor: string } | null>(null);
  // A floor closes with its place.
  if (open && open.buildingId !== pinnedId) setOpen(null);
  const [focus] = useState(createFloorFocus);
  const [floors] = useState(createFloorFocus);
  const plans = usePlans(pinnedId); // before a floor is asked for, so that it opens at once

  const building = open ? summaries.get(open.buildingId) : undefined;
  const floor = building?.floors.find(f => f.floor === open?.floor);
  const data = plans.status === 'ready' && plans.data.buildingId === open?.buildingId ? plans.data : null;
  const plan = data?.floors.find(f => f.floor === open?.floor);

  const rooms = useRooms(open ? building : undefined, at);
  const { minutes } = torontoParts(viewedAt(viewsAt, rooms.when));
  const hour = Math.round(minutes / 60 / HOUR_STEP) * HOUR_STEP;
  const live = rooms.res.status === 'ready' && rooms.res.data.liveAvailable ? rooms.res.data.rooms : null;
  const when = rooms.when.getTime();
  const taken = useMemo(() => (plan && building ? takenOn(plan, building, hour, me) : null), [plan, building, hour, me]);
  const limits = useMemo(() => (plan && building ? limitsOn(plan, building, me) : null), [plan, building, me]);
  const closed = useMemo(() => (plan && building ? closedOn(plan, building, me) : undefined), [plan, building, me]);
  const planRooms = useMemo(() => (plan && building ? roomsOn(plan, building, live, new Date(when)) : null), [plan, building, live, when]);
  const now = useMemo(() => (plan && taken && limits && planRooms ? floorNow(plan, taken, limits, planRooms, closed) : null), [plan, taken, limits, planRooms, closed]);
  const buildingId = open?.buildingId;
  const frame = data?.frame;
  const scene = useMemo(() => (now && frame && buildingId ? { key: `${buildingId}/${now.plan.floor}`, buildingId, frame, now, free } : null), [now, frame, buildingId, free]);

  const letGo = useCallback(() => {
    for (const f of [focus, floors]) {
      f.point(null);
      f.pick(null);
    }
  }, [focus, floors]);
  const show = useCallback(
    (buildingId: string, floor: string) => {
      letGo();
      setOpen({ buildingId, floor });
    },
    [letGo],
  );
  const close = useCallback(() => {
    letGo();
    setOpen(null);
  }, [letGo]);
  // What was pointed at goes with its building: a row that is taken away under the pointer doesn't say that the pointer left.
  useEffect(() => () => floors.point(null), [openId, floors]);
  // Esc goes one step back out of the floor and leaves the building open: on its way up, the key gets here before the
  // listener on the window that closes the building.
  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault(); // or the browser takes it for Back as well (lib/mobile/back)
      if (focus.picked() !== null) focus.pick(null);
      else close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, focus, close]);

  return { view: building && floor ? { building, floor, plans, now, rooms } : null, scene, focus, floors, show, close };
}
