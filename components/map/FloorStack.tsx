'use client';

import { useLayoutEffect, useRef, useState } from 'react';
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

/** What a floor is painted: its walls and its roof. At first, like a building without live data. */
const unpainted = () => ({ walls: paintOf(statusColor('Unknown')).clone(), roof: paintOf(statusColor('Unknown')).clone() });

/** `roof`: nothing is on top of it. `lit`: this floor is the one pointed at (true), or another one is (false). */
function FloorSlab({ shell, slab, roof, mover, lit }: { shell: Shell; slab: Slab; roof: boolean; mover: SpotMover; lit: boolean | null }) {
  const { y, rise, height, own, above } = slab;
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.MeshLambertMaterial>(null);
  const walls = useRef<THREE.MeshLambertMaterial>(null);
  const line = useRef<THREE.LineBasicMaterial>(null);
  const rim = useRef<THREE.LineBasicMaterial>(null);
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
    top.current?.color.copy(shown.roof).multiplyScalar(shine);
    walls.current?.color.copy(shown.walls).multiplyScalar(shine);
    line.current?.color.copy(shown.walls).multiplyScalar(LINE_SHADE);
    // Under another floor the line round its roof is one of those between the floors, until they come apart.
    const catches = roof ? 1 : explode;
    rim.current?.color.copy(roof ? shown.roof : shown.walls).multiplyScalar(LINE_SHADE + (1 - LINE_SHADE) * catches).lerp(paintOf(THEME.text), lit ? 1 : RIM_TINT * catches);
  });
  return (
    <group ref={group} scale-y={height}>
      <mesh geometry={shell.solid} castShadow receiveShadow>
        <meshLambertMaterial ref={top} attach="material-0" {...BOARD} />
        <meshLambertMaterial ref={walls} attach="material-1" {...BOARD} />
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
