'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import { statusColor } from '@/lib/map/theme';
import { createFacade, type RoofMap } from './facade';
import { BOARD, LIGHTENED, paintOf } from './look';
import { type SpotMover, useSpotMotion } from './motion';
import { useRedrawShadows } from './shadows';
import type { Slab } from './slabs';

/** A building's shape at a height of 1, which each of its slabs scales. */
export interface Shell {
  solid: THREE.BufferGeometry;
  roof: RoofMap;
}

interface Props {
  shell: Shell;
  slabs: Slab[];
  mover: SpotMover;
  /** The floor that is pointed at: it lights up, and the others hold back. */
  pointed: string | null;
}

/** How light the floor pointed at is (1: like a building pointed at), and how much of their light the others keep. */
const LIT_SLAB = 1.5;
const BESIDE_POINTED = 0.15;
/** How tall a storey is in the middle one of the study buildings (m). */
const STOREY = 4.5;

/** A study building's slabs, which come apart when it is open. */
export default function FloorStack({ shell, slabs, mover, pointed }: Props) {
  const redraw = useRedrawShadows();
  useLayoutEffect(() => {
    redraw();
    return redraw;
  }, [redraw, shell, slabs.length]);
  const drawn = useRef(0);
  useSpotMotion(mover, ({ explode }) => {
    if (explode === drawn.current) return;
    drawn.current = explode;
    redraw();
  });
  return slabs.map((slab, i) => (
    <FloorSlab key={slab.key} shell={shell} slab={slab} lowest={i === 0} highest={i === slabs.length - 1} mover={mover} lit={pointed === null ? null : slab.key === pointed} />
  ));
}

/** What a floor is painted: its walls and its roof. At first, like a building without live data. */
const unpainted = () => ({ walls: paintOf(statusColor('Unknown')).clone(), roof: paintOf(statusColor('Unknown')).clone() });

interface SlabProps {
  shell: Shell;
  slab: Slab;
  lowest: boolean;
  highest: boolean;
  mover: SpotMover;
  /** Whether it is the floor pointed at (true) or another one is (false). */
  lit: boolean | null;
}

function FloorSlab({ shell, slab, lowest, highest, mover, lit }: SlabProps) {
  const { y, rise, height, own, above } = slab;
  const group = useRef<THREE.Group>(null);
  const board = useRef<THREE.MeshLambertMaterial>(null);
  const [facade] = useState(createFacade);
  useLayoutEffect(() => {
    facade.shape({ height, storeys: Math.max(1, Math.round(height / STOREY)), lowest, lit: lit === true, map: shell.roof });
  }, [facade, height, lowest, lit, shell]);
  // Its paint as last shown, and as it was before its colours last changed.
  const [shown] = useState(unpainted);
  const [before] = useState(unpainted);
  useLayoutEffect(() => {
    before.walls.copy(shown.walls);
    before.roof.copy(shown.roof);
  }, [before, shown, slab]);
  useSpotMotion(mover, ({ explode, light, turn }) => {
    group.current?.position.setY(y + rise * explode);
    shown.walls.lerpColors(before.walls, own, turn);
    shown.roof.lerpColors(above, own, explode);
    if (turn < 1) shown.roof.lerpColors(before.roof, shown.roof, turn);
    const shine = 1 + (LIGHTENED - 1) * (lit === null ? light : lit ? LIT_SLAB : light * BESIDE_POINTED);
    board.current?.color.copy(shown.walls).multiplyScalar(shine);
    facade.roof(shown.roof, shine, highest ? 1 : explode);
  });
  return (
    <group ref={group} scale-y={height}>
      <mesh geometry={shell.solid} castShadow receiveShadow>
        <meshLambertMaterial ref={board} {...BOARD} onBeforeCompile={facade.draw} />
      </mesh>
    </group>
  );
}
