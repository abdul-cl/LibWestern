'use client';

import type { ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ribbons, type Strip } from '@/lib/map/geometry';
import { THEME } from '@/lib/map/theme';
import type { CampusArea, CampusData } from '@/lib/map/types';
import { footprintShape, toWorld } from './footprint';

/** The ground reaches this far past the data bounds, so the map's edge melts into the fog. */
const MARGIN = 300;

// Everything here is flat and drawn in a fixed order (ground, campus, green, water, paths, roads) without writing depth,
// so coplanar layers never z-fight at any zoom; buildings are drawn after them and cover them as usual.
const ORDER = { ground: -6, campus: -5, green: -4, water: -3, path: -2, road: -1 } as const;

function areaGeometry(areas: CampusArea[]): THREE.BufferGeometry | null {
  if (!areas.length) return null;
  const parts = areas.map(a => {
    const g = toWorld(new THREE.ShapeGeometry(footprintShape(a.ring)));
    g.deleteAttribute('uv');
    return g;
  });
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function stripGeometry({ positions, indices }: Strip): THREE.BufferGeometry | null {
  if (!indices.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const up = new Float32Array(positions.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setIndex(indices);
  return g;
}

function Layer({ geometry, color, order, roughness = 1 }: { geometry: THREE.BufferGeometry | null; color: string; order: number; roughness?: number }) {
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} renderOrder={order} receiveShadow dispose={null}>
      <meshStandardMaterial color={color} roughness={roughness} metalness={0} depthWrite={false} />
    </mesh>
  );
}

interface Props {
  campus: CampusData;
  /** A click or tap that reached the ground (nothing interactive in front of it). */
  onClick(event: ThreeEvent<MouseEvent>): void;
}

/** Ground plane, campus land, green space, water, paths and roads. */
function Ground({ campus, onClick }: Props) {
  const { bounds, areas, roads } = campus;
  const plane = useMemo(
    () => ({
      width: bounds.maxX - bounds.minX + 2 * MARGIN,
      depth: bounds.maxZ - bounds.minZ + 2 * MARGIN,
      x: (bounds.minX + bounds.maxX) / 2,
      z: (bounds.minZ + bounds.maxZ) / 2,
    }),
    [bounds],
  );
  const layers = useMemo(
    () => ({
      campus: areaGeometry(areas.filter(a => a.kind === 'campus')),
      green: areaGeometry(areas.filter(a => a.kind === 'grass' || a.kind === 'pitch')),
      water: areaGeometry(areas.filter(a => a.kind === 'water')),
      paths: stripGeometry(ribbons(roads.filter(r => r.kind === 'path'))),
      roads: stripGeometry(ribbons(roads.filter(r => r.kind !== 'path'))),
    }),
    [areas, roads],
  );
  useEffect(
    () => () => {
      for (const g of Object.values(layers)) g?.dispose();
    },
    [layers],
  );

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[plane.x, 0, plane.z]} renderOrder={ORDER.ground} receiveShadow onClick={onClick}>
        <planeGeometry args={[plane.width, plane.depth]} />
        <meshStandardMaterial color={THEME.ground} roughness={1} metalness={0} depthWrite={false} />
      </mesh>
      <Layer geometry={layers.campus} color={THEME.campusGround} order={ORDER.campus} />
      <Layer geometry={layers.green} color={THEME.grass} order={ORDER.green} />
      <Layer geometry={layers.water} color={THEME.water} order={ORDER.water} roughness={0.35} />
      <Layer geometry={layers.paths} color={THEME.path} order={ORDER.path} />
      <Layer geometry={layers.roads} color={THEME.road} order={ORDER.road} />
    </group>
  );
}

export default memo(Ground);
