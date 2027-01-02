'use client';

import { useLayoutEffect, useRef } from 'react';
import type * as THREE from 'three';
import { statusColor, THEME } from '@/lib/map/theme';
import { BOARD, LIGHTENED, LINE_SHADE, paintOf, RIM_TINT } from './look';
import { type SpotMover, useSpotMotion } from './motion';
import { useRedrawShadows } from './shadows';
import type { Slab } from './slabs';

/** A building's shape at a height of 1, which each of its slabs scales. */
export interface Shell {
  solid: THREE.BufferGeometry;
  /** The edges round its roof, and the others. */
  rim: THREE.BufferGeometry;
  lines: THREE.BufferGeometry;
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
    <FloorSlab key={slab.key} shell={shell} slab={slab} roof={i === slabs.length - 1} mover={mover} lit={pointed === null ? null : slab.key === pointed} />
  ));
}

/** `roof`: nothing is on top of it. `lit`: this floor is the one pointed at (true), or another one is (false). */
function FloorSlab({ shell, slab, roof, mover, lit }: { shell: Shell; slab: Slab; roof: boolean; mover: SpotMover; lit: boolean | null }) {
  const { y, rise, height, together, apart } = slab;
  const group = useRef<THREE.Group>(null);
  const board = useRef<THREE.MeshLambertMaterial>(null);
  const line = useRef<THREE.LineBasicMaterial>(null);
  const rim = useRef<THREE.LineBasicMaterial>(null);
  // Its colour as last shown, and as it was before its colours last changed: that of a building without live data, to begin with.
  const shown = useRef(paintOf(statusColor('Unknown')).clone());
  const before = useRef(paintOf(statusColor('Unknown')).clone());
  useLayoutEffect(() => {
    before.current.copy(shown.current);
  }, [slab]);
  useSpotMotion(mover, ({ explode, light, turn }) => {
    group.current?.position.setY(y + rise * explode);
    const color = shown.current.lerpColors(together, apart, explode);
    if (turn < 1) color.lerpColors(before.current, color, turn);
    const shine = lit === null ? light : lit ? LIT_SLAB : light * BESIDE_POINTED;
    board.current?.color.copy(color).multiplyScalar(1 + (LIGHTENED - 1) * shine);
    line.current?.color.copy(color).multiplyScalar(LINE_SHADE);
    // Under another floor the line round its roof is one of those between the floors, until they come apart.
    const catches = roof ? 1 : explode;
    rim.current?.color.copy(color).multiplyScalar(LINE_SHADE + (1 - LINE_SHADE) * catches).lerp(paintOf(THEME.text), lit ? 1 : RIM_TINT * catches);
  });
  return (
    <group ref={group} scale-y={height}>
      <mesh geometry={shell.solid} castShadow receiveShadow>
        <meshLambertMaterial ref={board} {...BOARD} />
      </mesh>
      <lineSegments geometry={shell.lines}>
        <lineBasicMaterial ref={line} />
      </lineSegments>
      <lineSegments geometry={shell.rim}>
        <lineBasicMaterial ref={rim} />
      </lineSegments>
    </group>
  );
}
