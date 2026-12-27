'use client';

import { useFrame } from '@react-three/fiber';
import { useState } from 'react';
import type { FloorFocus } from '@/components/floor/focus';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { CampusBuilding } from '@/lib/map/types';
import { createMovers } from './motion';
import SpotBuilding, { type SpotHandlers, type SpotMotions } from './SpotBuilding';

interface Props {
  spots: readonly { id: string; building: CampusBuilding }[];
  summaries: ReadonlyMap<string, BuildingSummary>;
  /** The building under the pointer, the one whose popup is open, and that one again if the popup is pinned. */
  hoveredId: string | null;
  openId: string | null;
  chosenId: string | null;
  handlers: SpotHandlers;
  motions: SpotMotions;
  /** Which floor of the open building is pointed at. Null: its floors cannot be opened. */
  floors: FloorFocus | null;
}

/** The study buildings, and the one frame callback that moves them. */
export default function StudyBuildings({ spots, summaries, hoveredId, openId, chosenId, handlers, motions, floors }: Props) {
  const [movers] = useState(createMovers);
  // Before the anchors are read (priority 0), so the pills ride along.
  useFrame((state, delta) => {
    if (movers.step(delta)) state.invalidate();
  }, -2);
  return spots.map(({ id, building }) => (
    <SpotBuilding
      key={building.osmId}
      id={id}
      building={building}
      summary={summaries.get(id)}
      hovered={hoveredId === id}
      open={openId === id}
      chosen={chosenId === id}
      handlers={handlers}
      motions={motions}
      movers={movers}
      floors={floors}
    />
  ));
}
