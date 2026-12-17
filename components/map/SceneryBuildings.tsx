'use client';

import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '@/lib/map/theme';
import type { CampusBuilding } from '@/lib/map/types';
import { extrudeFootprint } from './footprint';
import { EDGE_ANGLE, MODEL_FINISH } from './look';

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!parts.length) return null;
  const geometry = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return geometry;
}

/**
 * Every building without a LibWestern id, merged into two meshes: campus buildings and the off-campus context.
 * Buildings with an id are drawn by SpotBuilding (interactive once their data arrives, muted until then).
 */
function SceneryBuildings({ buildings }: { buildings: CampusBuilding[] }) {
  const { campus, context, edges } = useMemo(() => {
    const onCampus: THREE.BufferGeometry[] = [];
    const offCampus: THREE.BufferGeometry[] = [];
    for (const b of buildings) {
      if (b.buildingId) continue;
      (b.campus ? onCampus : offCampus).push(extrudeFootprint(b.ring, b.holes, b.height));
    }
    const campus = merged(onCampus);
    // Context buildings are many and far away; their edges would only shimmer, so only campus gets outlines.
    return { campus, context: merged(offCampus), edges: campus ? new THREE.EdgesGeometry(campus, EDGE_ANGLE) : null };
  }, [buildings]);
  useEffect(
    () => () => {
      campus?.dispose();
      context?.dispose();
      edges?.dispose();
    },
    [campus, context, edges],
  );

  return (
    <group>
      {campus && (
        <mesh geometry={campus} castShadow receiveShadow dispose={null}>
          <meshStandardMaterial color={THEME.building} {...MODEL_FINISH} />
        </mesh>
      )}
      {edges && (
        <lineSegments geometry={edges} dispose={null}>
          <lineBasicMaterial color={THEME.buildingEdge} />
        </lineSegments>
      )}
      {context && (
        <mesh geometry={context} castShadow receiveShadow dispose={null}>
          <meshStandardMaterial color={THEME.contextBuilding} {...MODEL_FINISH} />
        </mesh>
      )}
    </group>
  );
}

export default memo(SceneryBuildings);
