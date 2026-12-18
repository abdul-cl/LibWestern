'use client';

import { tapSlop } from '@/lib/map/tap';
import { pointerTypeOf } from './pointerType';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { BuildingSummary } from '@/lib/map/buildings';
import { centroid } from '@/lib/map/geo';
import { ringRadius, settle, stackHeight } from '@/lib/map/geometry';
import { statusColor, THEME } from '@/lib/map/theme';
import type { CampusBuilding } from '@/lib/map/types';
import FloorStack from './FloorStack';
import { extrudeFootprint } from './footprint';
import { EDGE_ANGLE, GLOW_HOVER, GLOW_REST, SAND, SAND_EDGE, SAND_HOVER, SPOT_FINISH } from './look';
import { type MarkerPins, useMarkerPin } from './SpotMarker';

/** What pointer input on a spot building or its marker does (implemented by CampusCanvas). */
export interface SpotHandlers {
  /** The pointer (mouse or pen) entered or left the building. */
  over(id: string): void;
  out(id: string): void;
  /** The pointer entered or left the building's marker. */
  markerOver(id: string): void;
  markerOut(id: string): void;
  /** A tap on the building's marker. */
  markerTap(id: string): void;
  /** Click or tap. */
  select(id: string | null): void;
}

/** A spot building's animation state, eased every frame here and read by its floor stack and marker. */
export interface SpotMotion {
  /** 0 = floors stacked flush, 1 = floors apart. */
  explode: number;
  /** 0 = at rest, 1 = hovered. */
  glow: number;
}

/** Easing rate (per second): about 300 ms to settle. */
const RATE = 10;
/** Longest frame step we animate (s). With on-demand rendering the first frame after a pause reports the whole pause. */
const MAX_STEP = 1 / 30;
/** Glow kept by the selected building once the pointer has left it (the panel is still showing it). */
const SELECTED_GLOW = 0.55;
/** Ground halo: radius as a multiple of the footprint's, and its opacity at rest and added at full hover. */
const HALO_SPREAD = 1.8;
const HALO_REST = 0.3;
const HALO_HOVER = 0.55;

let haloTexture: THREE.CanvasTexture | null = null;

/** A soft round falloff (white centre, clear edge) shared by every halo. */
function haloMap(): THREE.CanvasTexture {
  if (haloTexture) return haloTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  haloTexture = new THREE.CanvasTexture(canvas);
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  return haloTexture;
}

interface Props {
  id: string;
  building: CampusBuilding;
  /** Undefined until /api/spots answers (or while it is down): a plain sand block, still hoverable, with no status tint. */
  summary: BuildingSummary | undefined;
  hovered: boolean;
  selected: boolean;
  handlers: SpotHandlers;
  /** Where this building's marker element is registered (the 3D side keeps it positioned). */
  pins: MarkerPins;
}

/** A footprint that carries a LibWestern building id: always a study building, with or without live data yet. */
export default function SpotBuilding({ id, building, summary, hovered, selected, handlers, pins }: Props) {
  // Height 1, scaled per use: the block, each floor slab and the hit volume share it. Disposed here, so the meshes
  // using it opt out of R3F's dispose-on-unmount (dispose={null}), which would free it under the others.
  const geometry = useMemo(() => extrudeFootprint(building.ring, building.holes, 1), [building]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, EDGE_ANGLE), [geometry]);
  useEffect(
    () => () => {
      geometry.dispose();
      edges.dispose();
    },
    [geometry, edges],
  );

  return (
    <LiveBuilding
      id={id}
      building={building}
      summary={summary}
      hovered={hovered}
      selected={selected}
      handlers={handlers}
      pins={pins}
      geometry={geometry}
      edges={edges}
    />
  );
}

interface LiveProps extends Props {
  geometry: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
}

function LiveBuilding({ id, building, summary, hovered, selected, handlers, pins, geometry, edges }: LiveProps) {
  const invalidate = useThree(s => s.invalidate);
  const motion = useRef<SpotMotion>({ explode: 0, glow: 0 });
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const halos = useMemo(() => haloMap(), []);
  const place = useMemo(() => {
    const c = centroid(building.ring);
    return { x: c[0], z: c[1], radius: ringRadius(building.ring, c) };
  }, [building.ring]);

  const floors = summary?.multiFloor ? summary.floors : null;
  const open = hovered || selected;
  const count = floors?.length ?? 1;
  // Fully exploded height: how far the marker rides up. The hit volume itself follows the visible stack (below).
  const top = stackHeight(building.height, count, 1);
  const hit = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    hit.current?.scale.set(1, stackHeight(building.height, count, motion.current.explode), 1);
  }, [building.height, count]);

  // Wake the on-demand render loop when a target changes; the frame callback keeps it awake until things settle.
  useEffect(() => {
    invalidate();
  }, [open, hovered, invalidate]);

  useFrame((state, delta) => {
    const m = motion.current;
    const dt = Math.min(delta, MAX_STEP);
    const explodeTo = open && floors ? 1 : 0;
    const glowTo = hovered ? 1 : selected ? SELECTED_GLOW : 0;
    m.explode = settle(m.explode, explodeTo, RATE, dt);
    m.glow = settle(m.glow, glowTo, RATE, dt);
    // The hit volume is as tall as the visible stack, so empty map behind a collapsed roof stays unhoverable. It grows
    // only while the building is hovered or open, and with the slabs, so crossing the gaps between floors never leaves it.
    hit.current?.scale.set(1, stackHeight(building.height, count, m.explode), 1);
    if (halo.current) halo.current.opacity = HALO_REST + HALO_HOVER * m.glow;
    if (m.explode !== explodeTo || m.glow !== glowTo) state.invalidate();
  }, -2);

  useMarkerPin(pins, id, place.x, place.z, building.height, top - building.height, motion);

  const haloSize = place.radius * 2 * HALO_SPREAD;
  return (
    <group>
      {floors ? (
        <FloorStack geometry={geometry} height={building.height} floors={floors} motion={motion} />
      ) : (
        <Block geometry={geometry} edges={edges} height={building.height} roof={summary ? statusColor(summary.best.label) : THEME.spot} motion={motion} />
      )}
      <mesh position={[place.x, 0.3, place.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[haloSize, haloSize]} />
        <meshBasicMaterial
          ref={halo}
          map={halos}
          color={THEME.accent}
          transparent
          opacity={HALO_REST}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* Invisible hit volume: the one object that takes this building's pointer events. */}
      <mesh
        ref={hit}
        geometry={geometry}
        visible={false}
        dispose={null}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (e.nativeEvent.pointerType !== 'touch') handlers.over(id);
        }}
        onPointerOut={() => handlers.out(id)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta <= tapSlop(pointerTypeOf(e.nativeEvent))) handlers.select(id);
        }}
      />
    </group>
  );
}

interface BlockProps {
  geometry: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
  height: number;
  /** Roof colour: the building's seat chance. */
  roof: string;
  motion: RefObject<SpotMotion>;
}

/** A single-floor spot building: a sand block whose roof shows its seat chance. */
function Block({ geometry, edges, height, roof, motion }: BlockProps) {
  const roofMat = useRef<THREE.MeshStandardMaterial>(null);
  const wallMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const { glow } = motion.current;
    const emissive = GLOW_REST + GLOW_HOVER * glow;
    if (wallMat.current) {
      wallMat.current.color.lerpColors(SAND, SAND_HOVER, glow);
      wallMat.current.emissiveIntensity = emissive;
    }
    if (roofMat.current) roofMat.current.emissiveIntensity = emissive;
  }, -1);
  return (
    <group scale={[1, height, 1]}>
      <mesh geometry={geometry} castShadow receiveShadow dispose={null}>
        <meshStandardMaterial ref={roofMat} attach="material-0" color={roof} emissive={roof} emissiveIntensity={GLOW_REST} {...SPOT_FINISH} />
        <meshStandardMaterial ref={wallMat} attach="material-1" color={THEME.spot} emissive={THEME.spot} emissiveIntensity={GLOW_REST} {...SPOT_FINISH} />
      </mesh>
      <lineSegments geometry={edges} dispose={null}>
        <lineBasicMaterial color={SAND_EDGE} />
      </lineSegments>
    </group>
  );
}
