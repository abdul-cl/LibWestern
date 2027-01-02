'use client';

import { type ThreeEvent, useThree } from '@react-three/fiber';
import { memo, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import type { FloorFocus } from '@/components/floor/focus';
import type { BuildingSummary } from '@/lib/map/buildings';
import { stackHeight } from '@/lib/map/geometry';
import { THEME } from '@/lib/map/theme';
import type { CampusBuilding } from '@/lib/map/types';
import FloorStack from './FloorStack';
import { extrudeFootprint, outlineEdges } from './footprint';
import { EDGE_ANGLE } from './look';
import { createSpotMover, type Movers, type SpotMotion, type SpotMover, useSpotMotion } from './motion';
import { floorAt, sameColours, slabsOf } from './slabs';
import { outlineSurface } from './surfaces';

/** What pointer input on a spot building or its marker does (implemented by useSceneRouter). */
export interface SpotHandlers {
  /** The pointer (mouse or pen) entered or left the building. */
  over(id: string): void;
  out(id: string): void;
  /** The pointer entered or left the building's marker. */
  markerOver(id: string): void;
  markerOut(id: string): void;
  /** A tap (or keyboard activation, pointerType 'keyboard') on the building's marker. */
  markerTap(id: string, pointerType: string): void;
  /** A click on the building: if it was a tap (the press barely moved), it selects the building or opens the `floor` it hit. */
  click(id: string, e: ThreeEvent<MouseEvent>, floor: string | null): void;
}

/** Each spot building's live motion by id, for the scene's anchor loop (a pill rides its floor stack up and down). */
export type SpotMotions = RefObject<Map<string, Readonly<SpotMotion>>>;

/** How far the open building stays lightened once the pointer has left it (its popup is still showing). */
const OPEN_LIGHT = 0.7;
/** The open building's outline on the ground: its width, and the gap between it and the walls (m). */
const OUTLINE = 1.8;
const OUTLINE_GAP = 2.2;

interface Props {
  id: string;
  building: CampusBuilding;
  /** Undefined until /api/spots answers (or while it is down): one block in the colour of an unknown, still hoverable. */
  summary: BuildingSummary | undefined;
  /** Under the pointer: lightened. */
  hovered: boolean;
  /** Its popup is open: its floors come apart, it stays a little lightened, and it has an accent outline round its foot. */
  open: boolean;
  handlers: SpotHandlers;
  /** Where this building's motion is registered while it is mounted. */
  motions: SpotMotions;
  movers: Movers;
  floors: FloorFocus | null;
}

/** The shapes a building's parts share, freed when it goes. */
function useShapes(building: CampusBuilding) {
  const shapes = useMemo(() => {
    const solid = extrudeFootprint(building.ring, building.holes, 1);
    return {
      shell: { solid, ...outlineEdges(solid, EDGE_ANGLE) },
      foot: outlineSurface(building.ring, OUTLINE_GAP, OUTLINE),
    };
  }, [building]);
  useEffect(
    () => () => {
      shapes.shell.solid.dispose();
      shapes.shell.rim.dispose();
      shapes.shell.lines.dispose();
      shapes.foot?.dispose();
    },
    [shapes],
  );
  return shapes;
}

/** A footprint that carries a LibWestern building id: always a study building, with or without live data yet. */
function SpotBuilding({ id, building, summary, hovered, open, handlers, motions, movers, floors }: Props) {
  const invalidate = useThree(s => s.invalidate);
  const { shell, foot } = useShapes(building);
  const slabs = useMemo(() => slabsOf(building.height, summary), [building.height, summary]);
  const [mover] = useState(createSpotMover);

  useLayoutEffect(() => {
    const registry = motions.current;
    registry.set(id, mover.motion);
    return () => {
      if (registry.get(id) === mover.motion) registry.delete(id);
    };
  }, [motions, id, mover]);

  const explode = open && slabs.length > 1 ? 1 : 0;
  const light = hovered ? 1 : open ? OPEN_LIGHT : 0;
  const outline = open ? 1 : 0;
  useEffect(() => {
    mover.aim({ explode, light, outline });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) mover.step(Infinity); // straight there
    movers.wake(mover);
    invalidate();
    return () => movers.drop(mover);
  }, [mover, movers, invalidate, explode, light, outline]);

  // New colours are turned to, whether they come with live data or with another time. The same ones again, half way there, go on from there.
  const painted = useRef(slabs);
  useLayoutEffect(() => {
    const was = painted.current;
    painted.current = slabs;
    if ((sameColours(was, slabs) && mover.motion.turn === 1) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    mover.recolour();
    movers.wake(mover);
    invalidate();
  }, [mover, movers, invalidate, slabs]);

  // The hit volume is as tall as the visible stack, so empty map behind a collapsed roof stays unhoverable. It grows only
  // while the building is open, and with the slabs, so crossing the gaps between floors never leaves it.
  const hit = useRef<THREE.Mesh>(null);
  useSpotMotion(mover, m => {
    hit.current?.scale.setY(stackHeight(building.height, slabs.length, m.explode));
  });

  // Once the building is open, each of its floors is something to point at and open.
  const pointed = useSyncExternalStore(
    useCallback(fn => floors?.subscribe(fn) ?? (() => {}), [floors]),
    () => (open ? (floors?.pointed() ?? null) : null),
    () => null,
  );
  const choice = open ? floors : null;
  const hitFloor = (e: ThreeEvent<PointerEvent | MouseEvent>) => (choice ? floorAt(slabs, summary, mover.motion.explode, e.point.y) : null);

  return (
    <group>
      <FloorStack shell={shell} slabs={slabs} mover={mover} pointed={slabs.length > 1 ? pointed : null} />
      {foot && <Outline geometry={foot} mover={mover} />}
      {/* Never drawn: the one object that takes this building's pointer events. */}
      <mesh
        ref={hit}
        geometry={shell.solid}
        visible={false}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (e.nativeEvent.pointerType !== 'touch') handlers.over(id);
        }}
        onPointerMove={
          choice
            ? (e: ThreeEvent<PointerEvent>) => {
                if (e.nativeEvent.pointerType !== 'touch') choice.point(e.nativeEvent.buttons ? null : hitFloor(e));
              }
            : undefined
        }
        onPointerOut={() => {
          choice?.point(null);
          handlers.out(id);
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          handlers.click(id, e, hitFloor(e));
        }}
      />
    </group>
  );
}

export default memo(SpotBuilding);

/** The open building's mark: an accent line on the ground, round its foot. */
function Outline({ geometry, mover }: { geometry: THREE.BufferGeometry; mover: SpotMover }) {
  const line = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  useSpotMotion(mover, ({ outline }) => {
    if (line.current) line.current.visible = outline > 0;
    if (material.current) material.current.opacity = outline;
  });
  return (
    <mesh ref={line} geometry={geometry}>
      <meshBasicMaterial ref={material} color={THEME.accent} transparent depthWrite={false} />
    </mesh>
  );
}
