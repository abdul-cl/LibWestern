'use client';

import { useLayoutEffect, useRef } from 'react';
import type * as THREE from 'three';
import { BOARD } from './look';
import { type SpotMover, useSpotMotion } from './motion';
import { useRedrawShadows } from './shadows';
import type { Slab } from './slabs';

/** A building's shape at a height of 1, which each of its slabs scales. */
export interface Shell {
  solid: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
}

interface Props {
  shell: Shell;
  slabs: Slab[];
  mover: SpotMover;
}

/** A study building's slabs, which come apart when it is open. */
export default function FloorStack({ shell, slabs, mover }: Props) {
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
  return slabs.map(slab => <FloorSlab key={slab.key} shell={shell} slab={slab} mover={mover} />);
}

function FloorSlab({ shell, slab, mover }: { shell: Shell; slab: Slab; mover: SpotMover }) {
  const { y, rise, height, top, wall } = slab;
  const group = useRef<THREE.Group>(null);
  const topBoard = useRef<THREE.MeshLambertMaterial>(null);
  const wallBoard = useRef<THREE.MeshLambertMaterial>(null);
  useSpotMotion(mover, ({ explode, light }) => {
    group.current?.position.setY(y + rise * explode);
    topBoard.current?.color.lerpColors(top.rest, top.light, light);
    wallBoard.current?.color.lerpColors(wall.rest, wall.light, light);
  });
  return (
    <group ref={group} scale-y={height}>
      {top === wall ? (
        <mesh key="plain" geometry={shell.solid} castShadow receiveShadow>
          <meshLambertMaterial ref={wallBoard} {...BOARD} />
        </mesh>
      ) : (
        <mesh key="topped" geometry={shell.solid} castShadow receiveShadow>
          <meshLambertMaterial ref={topBoard} attach="material-0" {...BOARD} />
          <meshLambertMaterial ref={wallBoard} attach="material-1" {...BOARD} />
        </mesh>
      )}
      <lineSegments geometry={shell.edges}>
        <lineBasicMaterial color={wall.rest} />
      </lineSegments>
    </group>
  );
}
