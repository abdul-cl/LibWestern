'use client';

import { useMemo } from 'react';
import type { BuildingSummary } from '@/lib/map/buildings';
import { footing } from '@/lib/map/footing';
import { markerLabel } from '@/lib/map/markers';
import type { CampusData, XZ } from '@/lib/map/types';

/** Where a study building's anchor sits: about the middle of its roof, on top of its stack of `floors`. */
export interface Place {
  id: string;
  x: number;
  z: number;
  height: number;
  floors: number;
  /** The footprint itself. */
  ring: readonly XZ[];
}

/** The campus's study buildings, with what the scene needs of each: its footprint, its label and where its anchor sits. */
export function useStudyBuildings(campus: CampusData, summaries: Map<string, BuildingSummary>) {
  const spots = useMemo(
    () => campus.buildings.flatMap(b => (b.buildingId ? [{ id: b.buildingId, building: b, foot: footing(b.ring, b.holes) }] : [])),
    [campus.buildings],
  );
  // A marker for every spot building (a dash until its data arrives), the one with the most seats last so it draws on top
  // where markers overlap.
  const markers = useMemo(() => {
    const seats = (s: BuildingSummary | undefined) => s?.views.reduce((n, v) => n + v.spot.seats, 0) ?? 0;
    return spots
      .map(({ id, building }) => ({ key: building.osmId, id, label: markerLabel(id, summaries.get(id)), seats: seats(summaries.get(id)) }))
      .sort((a, b) => a.seats - b.seats);
  }, [spots, summaries]);
  const labels = useMemo(() => new Map(markers.map(m => [m.id, m.label])), [markers]);
  const places = useMemo(
    () =>
      spots.map(({ id, building, foot: [x, z] }): Place => {
        const summary = summaries.get(id);
        return { id, x, z, height: building.height, floors: summary?.multiFloor ? summary.floors.length : 1, ring: building.ring };
      }),
    [spots, summaries],
  );
  const placeById = useMemo(() => new Map(places.map(p => [p.id, p])), [places]);
  return { spots, markers, labels, places, placeById };
}
