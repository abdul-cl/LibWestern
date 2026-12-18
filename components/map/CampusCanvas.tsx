'use client';

import { MapControls, useCursor } from '@react-three/drei';
import { Canvas, events as createPointerEvents, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  type ComponentRef,
  type CSSProperties,
  type Ref,
  type RefObject,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import * as THREE from 'three';
import type { BuildingSummary } from '@/lib/map/buildings';
import { controlSettings } from '@/lib/map/controls';
import { pointerNdc } from '@/lib/map/pointer';
import { tapSlop } from '@/lib/map/tap';
import { type CameraStart, cameraStart } from '@/lib/map/geometry';
import { markerLabel } from '@/lib/map/markers';
import { THEME } from '@/lib/map/theme';
import type { CampusData } from '@/lib/map/types';
import Ground from './Ground';
import SceneryBuildings from './SceneryBuildings';
import { pointerTypeOf } from './pointerType';
import SpotBuilding, { type SpotHandlers } from './SpotBuilding';
import SpotMarker from './SpotMarker';

export interface CampusCanvasProps {
  campus: CampusData;
  summaries: Map<string, BuildingSummary>;
  hoveredId: string | null;
  selectedId: string | null;
  onHover(id: string | null): void;
  onSelect(id: string | null): void;
  /** Filled with the camera handle once the scene is up. */
  ref?: Ref<CampusHandle>;
}

/** What the rest of the app can ask of the camera. */
export interface CampusHandle {
  /** Glides back to the opening view. */
  resetView(): void;
}

type Controls = ComponentRef<typeof MapControls>;
type Bounds = CampusData['bounds'];

// Light: a warm sky over a dark brown bounce, plus a low afternoon sun from the west-south-west, so the south and east
// walls the opening camera looks at split into lit and shaded faces. Tuned (no tone mapping) so roofs show the palette.
const SKY = '#f3e5d2';
const BOUNCE = '#2c2219';
const SKY_INTENSITY = 1.7;
const SUN_COLOR = '#ffdcb0';
const SUN_INTENSITY = 1.9;
const SUN_BEARING = (235 * Math.PI) / 180; // compass bearing the light comes from
const SUN_ELEVATION = (48 * Math.PI) / 180;
const SUN_DISTANCE = 1800;
const SUN_POSITION: [number, number, number] = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // east
  Math.sin(SUN_ELEVATION) * SUN_DISTANCE,
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // south (bearing 0 = north = -z)
];
/** Half the width of the area that gets shadows (m), centred on Weldon. */
const SHADOW_REACH = 1600;

/** Fog starts and ends at these multiples of the camera's distance to its target, so the fade looks alike at any zoom. */
const FOG_NEAR = 1.35;
const FOG_FAR = 4;


/** How far past the campus edge the camera target may go (m), so panning near the edge does not feel stuck. */
const EDGE_MARGIN = 150;
/** Reset view: the camera closes in on the start at this rate (1/s), about 500 ms to settle. */
const RESET_RATE = 9;
const CANVAS_STYLE: CSSProperties = { position: 'absolute', inset: 0 };
const COARSE = '(pointer: coarse)';

/**
 * The Canvas's event source is the stage, not the canvas element, and pills inside it can be the event target, so the
 * default offsetX/Y pointer is wrong. Use client coordinates relative to the stage's rectangle (the stage does not
 * sit at the top-left of the window: the top bar is above it).
 */
const stageEvents: Parameters<typeof Canvas>[0]['events'] = store => ({
  ...createPointerEvents(store),
  compute(event, state) {
    const rect = (event.currentTarget as Element | null)?.getBoundingClientRect() ?? state.size;
    const { x, y } = pointerNdc(event.clientX, event.clientY, rect);
    state.pointer.set(x, y);
    state.raycaster.setFromCamera(state.pointer, state.camera);
  },
});

/** True on a touch screen, following changes (a tablet docked to a mouse, devtools device mode). */
function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    notify => {
      const mq = window.matchMedia(COARSE);
      mq.addEventListener('change', notify);
      return () => mq.removeEventListener('change', notify);
    },
    () => window.matchMedia(COARSE).matches,
    () => false,
  );
}

interface Router {
  handlers: SpotHandlers;
  dragStart(): void;
  dragEnd(): void;
  /** A click on the background, past the ground. */
  missed(): void;
  groundClick(e: ThreeEvent<MouseEvent>): void;
}

/**
 * Turns scene and marker pointer events into MapApp's onHover/onSelect. The hovered building is the marker under the
 * pointer, else the building under it. Hover changes wait while the camera is being dragged, and are only reported
 * when they change (so a zoom after Esc does not reopen the panel).
 */
function useRouter(onHover: (id: string | null) => void, onSelect: (id: string | null) => void): Router {
  const latest = useRef({ onHover, onSelect });
  useLayoutEffect(() => {
    latest.current = { onHover, onSelect };
  });
  const pointer = useRef({ scene: null as string | null, marker: null as string | null, dragging: false, reported: null as string | null, });

  return useMemo(() => {
    const report = () => {
      const p = pointer.current;
      const id = p.marker ?? p.scene;
      if (p.dragging || id === p.reported) return;
      p.reported = id;
      latest.current.onHover(id);
    };
    const select = (id: string | null) => latest.current.onSelect(id);
    return {
      handlers: {
        over: id => {
          pointer.current.scene = id;
          report();
        },
        out: id => {
          if (pointer.current.scene !== id) return;
          pointer.current.scene = null;
          report();
        },
        markerOver: id => {
          pointer.current.marker = id;
          report();
        },
        markerOut: id => {
          if (pointer.current.marker !== id) return;
          pointer.current.marker = null;
          report();
        },
        markerTap: select,
        select,
      },
      dragStart: () => {
        pointer.current.dragging = true;
      },
      dragEnd: () => {
        pointer.current.dragging = false;
        report();
      },
      missed: () => select(null),
      groundClick: e => {
        if (e.delta <= tapSlop(pointerTypeOf(e.nativeEvent))) select(null);
      },
    };
  }, []);
}

/** The single warm sun; its shadow camera covers the campus and its neighbourhood. */
function Sun() {
  const light = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    Object.assign(shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 10, far: SUN_DISTANCE * 2.2 });
    shadow.camera.updateProjectionMatrix();
  }, []);
  return (
    <directionalLight
      ref={light}
      position={SUN_POSITION}
      color={SUN_COLOR}
      intensity={SUN_INTENSITY}
      castShadow
      shadow-mapSize={[4096, 4096]}
      shadow-bias={-0.0002}
      shadow-normalBias={0.8}
    />
  );
}

/** Keeps the fog at the same depth relative to the view as the camera zooms. */
function FogFollowsCamera() {
  useFrame(({ camera, scene, controls }) => {
    const fog = scene.fog;
    const target = (controls as Controls | null)?.target;
    if (!(fog instanceof THREE.Fog) || !target) return;
    const d = camera.position.distanceTo(target);
    fog.near = d * FOG_NEAR;
    fog.far = d * FOG_FAR;
  });
  return null;
}

interface ControlsProps {
  target: [number, number, number];
  bounds: Bounds;
  coarse: boolean;
  onStart(): void;
  onEnd(): void;
}

/**
 * Map-style camera, its target kept on the map. Mouse: drag pans, right-drag rotates, wheel zooms toward the cursor.
 * Touch: one finger pans, two fingers pinch-zoom (toward the fingers) and pan, no rotation.
 */
function CameraControls({ target, bounds, coarse, onStart, onEnd }: ControlsProps) {
  const controls = useRef<Controls>(null);
  const keepOnMap = useCallback(() => {
    const c = controls.current;
    if (!c) return;
    const t = c.target;
    const x = THREE.MathUtils.clamp(t.x, bounds.minX - EDGE_MARGIN, bounds.maxX + EDGE_MARGIN);
    const z = THREE.MathUtils.clamp(t.z, bounds.minZ - EDGE_MARGIN, bounds.maxZ + EDGE_MARGIN);
    if (x === t.x && z === t.z) return;
    // Move the camera with the target so the view slides along the edge instead of turning.
    c.object.position.x += x - t.x;
    c.object.position.z += z - t.z;
    t.x = x;
    t.z = z;
  }, [bounds]);
  // Remounted when the input kind changes, so no setting from the other kind lingers.
  return (
    <MapControls
      key={coarse ? 'touch' : 'mouse'}
      ref={controls}
      makeDefault
      target={target}
      enableDamping
      {...controlSettings(coarse)}
      onChange={keepOnMap}
      onStart={onStart}
      onEnd={onEnd}
    />
  );
}

/** Exposes the camera handle and runs its animations (the scene renders on demand, so each frame asks for the next). */
function CameraRig({ handle, start }: { handle: Ref<CampusHandle> | undefined; start: CameraStart }) {
  const controls = useThree(s => s.controls) as Controls | null;
  const invalidate = useThree(s => s.invalidate);
  const goal = useMemo(() => ({ position: new THREE.Vector3(...start.position), target: new THREE.Vector3(...start.target) }), [start]);
  const gliding = useRef(false);

  // Touching the map takes over from a glide.
  useLayoutEffect(() => {
    if (!controls) return;
    const stop = () => {
      gliding.current = false;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useImperativeHandle(
    handle,
    () => ({
      resetView() {
        gliding.current = true;
        invalidate();
      },
    }),
    [invalidate],
  );

  useFrame(({ camera }, delta) => {
    if (!gliding.current || !controls) return;
    const k = 1 - Math.exp(-RESET_RATE * Math.min(delta, 0.1));
    camera.position.lerp(goal.position, k);
    controls.target.lerp(goal.target, k);
    if (camera.position.distanceToSquared(goal.position) + controls.target.distanceToSquared(goal.target) < 0.01) {
      camera.position.copy(goal.position);
      controls.target.copy(goal.target);
      gliding.current = false;
    }
    controls.update();
    invalidate(); // keep going until it lands (controls.update also asks for a frame via onChange; this covers the last one)
  });
  return null;
}

/** The 3D campus: ground, scenery, spot buildings with floor stacks and markers, lights and the map camera. */
export default function CampusCanvas({ campus, summaries, hoveredId, selectedId, onHover, onSelect, ref }: CampusCanvasProps) {
  const start = useMemo(() => cameraStart(campus.bounds), [campus.bounds]);
  const camera = useMemo(() => ({ position: start.position, fov: 40, near: 3, far: 9000 }), [start]);
  const spots = useMemo(
    () => campus.buildings.flatMap(b => (b.buildingId ? [{ id: b.buildingId, building: b }] : [])),
    [campus.buildings],
  );
  // A marker for every spot building (a dash until its data arrives), the one with the most seats last so it draws on top
  // where markers overlap.
  const markers = useMemo(() => {
    const seats = (s: BuildingSummary | undefined) => s?.views.reduce((n, v) => n + v.spot.seats, 0) ?? 0;
    return spots
      .map(({ id, building }) => ({ key: building.osmId, id, label: markerLabel(id, summaries.get(id)), seats: seats(summaries.get(id)) }))
      .sort((a, b) => a.seats - b.seats);
  }, [spots, summaries]);
  const pins = useRef(new Map<string, HTMLElement>());
  const router = useRouter(onHover, onSelect);
  const coarse = useCoarsePointer();
  const stage = useRef<HTMLDivElement>(null);
  useCursor(hoveredId !== null);

  return (
    // The stage is the one gesture surface: it is the Canvas's event source, so the 3D scene and the camera controls
    // listen here, and the marker overlay inside it is part of it (a pan or pinch can start on a pill).
    <div ref={stage} className="map-stage">
      <Canvas
        style={CANVAS_STYLE}
        eventSource={stage as RefObject<HTMLElement>}
        events={stageEvents}
        dpr={[1, 2]}
        flat
        shadows="percentage"
        frameloop="demand"
        camera={camera}
        onPointerMissed={router.missed}
      >
        <color attach="background" args={[THEME.bg]} />
        <fog attach="fog" args={[THEME.bg, 1200, 3600]} />
        <hemisphereLight args={[SKY, BOUNCE, SKY_INTENSITY]} />
        <Sun />
        <FogFollowsCamera />
        <CameraRig handle={ref} start={start} />
        <CameraControls target={start.target} bounds={campus.bounds} coarse={coarse} onStart={router.dragStart} onEnd={router.dragEnd} />
        <Ground campus={campus} onClick={router.groundClick} />
        <SceneryBuildings buildings={campus.buildings} />
        {spots.map(({ id, building }) => (
          <SpotBuilding
            key={building.osmId}
            id={id}
            building={building}
            summary={summaries.get(id)}
            hovered={hoveredId === id}
            selected={selectedId === id}
            handlers={router.handlers}
            pins={pins}
          />
        ))}
      </Canvas>
      {/* Above the canvas. Pills take pointer events but let gestures through (see useTap). */}
      <div className="spot-markers">
        {markers.map(({ key, id, label }) => (
          <SpotMarker
            key={key}
            id={id}
            label={label}
            active={hoveredId === id || selectedId === id}
            handlers={router.handlers}
            pins={pins}
          />
        ))}
      </div>
    </div>
  );
}
