'use client';

import type { ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mapPresence } from '@/lib/map/edgeFade';
import { centroid } from '@/lib/map/geo';
import { type Prism, prismPicker } from '@/lib/map/prisms';
import { THEME } from '@/lib/map/theme';
import type { CampusBuilding, CampusData } from '@/lib/map/types';
import { BOARD, EDGE_ANGLE, SCENERY_EDGE } from './look';
import { type Mass, massing, massingEdges } from './massing';
import { useRedrawShadows } from './shadows';

/** Buildings with less of the map than this left under them are not built. */
const GONE = 0.05;

/** A raycast that meets the nearest of `blocks`, for the one object that stands in for them all. */
function raycastBlocks(blocks: readonly Prism[]): THREE.Object3D['raycast'] {
  const pick = prismPicker(blocks);
  return function raycast(this: THREE.Object3D, { ray, near, far }, hits) {
    const { origin: o, direction: d } = ray;
    const distance = pick(o.x, o.y, o.z, d.x, d.y, d.z);
    if (!Number.isFinite(distance) || distance < near || distance > far) return;
    hits.push({ distance, point: ray.at(distance, new THREE.Vector3()), object: this });
  };
}

const stop = (e: ThreeEvent<PointerEvent>) => e.stopPropagation();

interface Props {
  buildings: CampusBuilding[];
  bounds: CampusData['bounds'];
  /** A click or tap on one of them: to the map, the same as one on the ground. */
  onClick(event: ThreeEvent<MouseEvent>): void;
}

/**
 * Every building without a LibWestern id, in two meshes: campus buildings and the off-campus context. Buildings with an id
 * are drawn by StudyBuildings. These have nothing to tell, but they are in the way: a study building behind one cannot be
 * pointed at through it.
 */
function SceneryBuildings({ buildings, bounds, onClick }: Props) {
  const redraw = useRedrawShadows();
  const { campus, context, edges, raycast } = useMemo(() => {
    const presence = mapPresence(bounds);
    const masses = (campus: boolean) =>
      buildings.flatMap((b): Mass[] => {
        if (b.buildingId || b.campus !== campus) return [];
        const left = presence(...centroid(b.ring));
        // They sink as they fade, so none leaves a dark wall or a shadow behind at the map's edge.
        return left < GONE ? [] : [{ ring: b.ring, holes: b.holes, height: b.height * left, left }];
      });
    const onCampus = masses(true);
    const offCampus = masses(false);
    return {
      campus: massing(onCampus, THEME.building),
      context: massing(offCampus, THEME.contextBuilding),
      // Context buildings are many and far away; their edges would only shimmer, so only campus gets outlines.
      edges: massingEdges(onCampus, SCENERY_EDGE, EDGE_ANGLE),
      raycast: raycastBlocks([...onCampus, ...offCampus]),
    };
  }, [buildings, bounds]);
  useLayoutEffect(() => {
    redraw();
    return redraw;
  }, [redraw, campus, context]);
  useEffect(
    () => () => {
      campus.dispose();
      context.dispose();
      edges.dispose();
    },
    [campus, context, edges],
  );

  return (
    <group>
      <mesh geometry={campus} castShadow receiveShadow>
        <meshLambertMaterial color={THEME.building} vertexColors {...BOARD} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={SCENERY_EDGE} vertexColors />
      </lineSegments>
      <mesh geometry={context} castShadow receiveShadow>
        <meshLambertMaterial color={THEME.contextBuilding} vertexColors {...BOARD} />
      </mesh>
      <object3D
        raycast={raycast}
        onPointerOver={stop}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onClick(e);
        }}
      />
    </group>
  );
}

export default memo(SceneryBuildings);
