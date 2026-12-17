'use client';

import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { FloorSummary } from '@/lib/map/buildings';
import { floorSlabs } from '@/lib/map/geometry';
import { statusColor, THEME } from '@/lib/map/theme';
import { GLOW_HOVER, GLOW_REST, SAND, SAND_HOVER, SPOT_FINISH } from './look';
import type { SpotMotion } from './SpotBuilding';

/** Seam left between stacked floors so each still reads as its own slab when the stack is collapsed (m). */
const SEAM = 0.35;

interface Props {
  /** The footprint extruded to a height of 1; each slab scales it. */
  geometry: THREE.BufferGeometry;
  height: number;
  /** Bottom to top. */
  floors: FloorSummary[];
  motion: RefObject<SpotMotion>;
}

/** A multi-floor building as one slab per floor, coloured by that floor's seat chance, under a sand roof. */
export default function FloorStack({ geometry, height, floors, motion }: Props) {
  const count = floors.length;
  const flush = useMemo(() => floorSlabs(height, count, 0), [height, count]);
  const apart = useMemo(() => floorSlabs(height, count, 1), [height, count]);
  const stack = useRef<THREE.Group>(null);

  useFrame(() => {
    const slabs = stack.current?.children;
    if (!slabs) return;
    const { explode, glow } = motion.current;
    const emissive = GLOW_REST + GLOW_HOVER * glow;
    for (let i = 0; i < slabs.length && i < count; i++) {
      const slab = slabs[i] as THREE.Mesh;
      slab.position.y = flush[i].y + (apart[i].y - flush[i].y) * explode;
      if (!Array.isArray(slab.material) || slab.material.length < 2) continue;
      const materials = slab.material as THREE.MeshStandardMaterial[];
      materials[0].emissiveIntensity = emissive;
      materials[1].emissiveIntensity = emissive;
      if (i === count - 1) materials[0].color.lerpColors(SAND, SAND_HOVER, glow);
    }
  }, -1);

  return (
    <group ref={stack}>
      {floors.map((f, i) => {
        const color = statusColor(f.estimate.label);
        const roof = i === count - 1;
        const { y, h } = flush[i];
        return (
          <mesh key={f.floor} geometry={geometry} position-y={y} scale-y={roof ? h : Math.max(h - SEAM, h * 0.6)} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial
              attach="material-0"
              color={roof ? THEME.spot : color}
              emissive={roof ? THEME.spot : color}
              emissiveIntensity={GLOW_REST}
              {...SPOT_FINISH}
            />
            <meshStandardMaterial attach="material-1" color={color} emissive={color} emissiveIntensity={GLOW_REST} {...SPOT_FINISH} />
          </mesh>
        );
      })}
    </group>
  );
}
