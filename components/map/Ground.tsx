'use client';

import type { ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { mapPresence } from '@/lib/map/edgeFade';
import { ribbons } from '@/lib/map/geometry';
import { THEME } from '@/lib/map/theme';
import type { CampusData } from '@/lib/map/types';
import { areaSurface, fadeOut, groundSheet, stripSurface } from './surfaces';

/** The ground reaches this far past the data bounds, where it is the background's colour but still takes clicks. */
const MARGIN = 300;
/** Its squares (m): several to the band across which the map fades out. */
const SQUARE = 50;

// Everything here is flat and drawn in a fixed order (ground, campus, green, water, paths, roads) without writing depth,
// so coplanar layers never z-fight at any zoom; buildings are drawn after them and cover them as usual.
const ORDER = { ground: -6, campus: -5, green: -4, water: -3, path: -2, road: -1 } as const;

interface LayerProps {
  geometry: THREE.BufferGeometry | null;
  color: string;
  order: number;
  onClick?(event: ThreeEvent<MouseEvent>): void;
}

function Layer({ geometry, color, order, onClick }: LayerProps) {
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} renderOrder={order} receiveShadow onClick={onClick}>
      <meshLambertMaterial color={color} vertexColors depthWrite={false} />
    </mesh>
  );
}

interface Props {
  campus: CampusData;
  /** A click or tap that reached the ground (nothing interactive in front of it). */
  onClick(event: ThreeEvent<MouseEvent>): void;
}

/** Ground plane, campus land, green space, water, paths and roads, all fading into the background at the map's edge. */
function Ground({ campus, onClick }: Props) {
  const { bounds, areas, roads } = campus;
  const layers = useMemo(() => {
    const presence = mapPresence(bounds);
    const layer = (geometry: THREE.BufferGeometry | null, paint: string) => geometry && fadeOut(geometry, paint, presence);
    return {
      ground: layer(groundSheet(bounds, MARGIN, SQUARE), THEME.ground),
      campus: layer(areaSurface(areas.filter(a => a.kind === 'campus')), THEME.campusGround),
      green: layer(areaSurface(areas.filter(a => a.kind === 'grass' || a.kind === 'pitch')), THEME.grass),
      water: layer(areaSurface(areas.filter(a => a.kind === 'water')), THEME.water),
      paths: layer(stripSurface(ribbons(roads.filter(r => r.kind === 'path'))), THEME.path),
      roads: layer(stripSurface(ribbons(roads.filter(r => r.kind !== 'path'))), THEME.road),
    };
  }, [bounds, areas, roads]);
  useEffect(
    () => () => {
      for (const g of Object.values(layers)) g?.dispose();
    },
    [layers],
  );

  return (
    <group>
      <Layer geometry={layers.ground} color={THEME.ground} order={ORDER.ground} onClick={onClick} />
      <Layer geometry={layers.campus} color={THEME.campusGround} order={ORDER.campus} />
      <Layer geometry={layers.green} color={THEME.grass} order={ORDER.green} />
      <Layer geometry={layers.water} color={THEME.water} order={ORDER.water} />
      <Layer geometry={layers.paths} color={THEME.path} order={ORDER.path} />
      <Layer geometry={layers.roads} color={THEME.road} order={ORDER.road} />
    </group>
  );
}

export default memo(Ground);
