'use client';

import { useCursor } from '@react-three/drei';
import { Canvas, events as createPointerEvents, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  type CSSProperties,
  type Ref,
  type RefObject,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import { type Anchor, type AnchorStore, anchorFromNdc, anchorHeight } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import { controlSettings } from '@/lib/map/controls';
import { focusShift } from '@/lib/map/focus';
import { centroid } from '@/lib/map/geo';
import { clickPointerType, pointerNdc } from '@/lib/map/pointer';
import { tapSlop } from '@/lib/map/tap';
import { type CameraStart, cameraStart } from '@/lib/map/geometry';
import { markerLabel } from '@/lib/map/markers';
import { THEME } from '@/lib/map/theme';
import type { CampusData } from '@/lib/map/types';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import EdgePointers from './EdgePointers';
import Ground from './Ground';
import MapControls, { type MapControlsImpl } from './MapControls';
import SceneryBuildings from './SceneryBuildings';
import SpotBuilding, { type SpotHandlers, type SpotMotion, type SpotMotions } from './SpotBuilding';
import { renderBudget } from '@/lib/mobile/render';
import SpotMarker, { type MarkerPins, type PillWrite, placePill, unwrittenPill } from './SpotMarker';

export interface CampusCanvasProps {
  campus: CampusData;
  summaries: Map<string, BuildingSummary>;
  /** Filled every frame with each study building's screen anchor; the pills, the popup and edge pointers follow it. */
  anchors: AnchorStore;
  /** The building under the pointer: it glows. */
  hoveredId: string | null;
  /** The building whose popup is open: its floors come apart and its pill steps aside for the popup. */
  selectedId: string | null;
  /**
   * That popup is pinned (a click or tap), not a hover preview. A preview's pill stays where it was, still taking the
   * pointer, so a pointer resting on it keeps the preview open; a pinned popup's pill follows its building out of sight
   * and lets the pointer through to the map.
   */
  pinned: boolean;
  /** The phone layout: a lighter render budget, and no popup, so no pill is covered and none is held. */
  phone: boolean;
  onHover(id: string | null): void;
  /** A click or tap on a building or its pill (`touch`: by a finger), or on empty map (null). */
  onSelect(id: string | null, touch: boolean): void;
  /** A pointer at the map's edge was tapped or clicked (`touch`: by a finger): go to that building and open it. */
  onGoTo(id: string, touch: boolean): void;
  /** Filled with the camera handle once the scene is up. */
  ref?: Ref<CampusHandle>;
}

/** What the rest of the app can ask of the camera. */
export interface CampusHandle {
  /** Glides back to the opening view. */
  resetView(): void;
  /**
   * Glides the map (camera and target together, keeping distance and angles) so building `id`'s anchor, at its opened
   * height, ends at the horizontal centre and `screenY` (a fraction of the stage height; default 0.5) down. ~450 ms.
   */
  focusBuilding(id: string, opts?: { screenY?: number }): void;
}

/** Where a study building's anchor sits: its footprint's centroid, on top of its stack of `floors`. */
interface Place {
  id: string;
  x: number;
  z: number;
  height: number;
  floors: number;
}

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
/** Camera glides close in on their goal at these rates (1/s): reset view about 500 ms to settle, focus about 450 ms. */
const RESET_RATE = 9;
const FOCUS_RATE = 10;
const CANVAS_STYLE: CSSProperties = { position: 'absolute', inset: 0 };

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

interface Router {
  handlers: SpotHandlers;
  /** A press began on the stage (anywhere: scene, pill or edge pointer). */
  pressed(e: { pointerType: string }): void;
  dragStart(): void;
  dragEnd(): void;
  /** A click on the background, past the ground. */
  missed(): void;
  groundClick(e: ThreeEvent<MouseEvent>): void;
  /** The mouse is over an edge pointer (it sits above the scene): no building is hovered while it is. */
  chipOver(over: boolean): void;
}

/**
 * Turns scene and marker pointer events into MapApp's onHover/onSelect. The hovered building is the marker under the
 * pointer, else the building under it. Hover changes wait while the camera is being dragged, and are only reported
 * when they change (so a zoom after Esc does not reopen the popup).
 */
function useRouter(onHover: (id: string | null) => void, onSelect: (id: string | null, touch: boolean) => void): Router {
  const latest = useRef({ onHover, onSelect });
  useLayoutEffect(() => {
    latest.current = { onHover, onSelect };
  });
  const pointer = useRef({
    scene: null as string | null,
    marker: null as string | null,
    chip: false,
    dragging: false,
    reported: null as string | null,
    /** The pointer type of the last press on the stage, for a click that carries none. */
    press: null as string | null,
  });

  return useMemo(() => {
    const report = () => {
      const p = pointer.current;
      const id = p.chip ? null : (p.marker ?? p.scene);
      if (p.dragging || id === p.reported) return;
      p.reported = id;
      latest.current.onHover(id);
    };
    const select = (id: string | null, pointerType: string) => latest.current.onSelect(id, pointerType === 'touch');
    /** The pointer type of a click on the scene if it was a tap (the press barely moved), else null. */
    const tapType = (e: ThreeEvent<MouseEvent>): string | null => {
      const pointerType = clickPointerType(e.nativeEvent, pointer.current.press);
      return e.delta <= tapSlop(pointerType) ? pointerType : null;
    };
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
        click: (id, e) => {
          const pointerType = tapType(e);
          if (pointerType !== null) select(id, pointerType);
        },
      },
      pressed: e => {
        pointer.current.press = e.pointerType;
      },
      dragStart: () => {
        pointer.current.dragging = true;
      },
      dragEnd: () => {
        pointer.current.dragging = false;
        report();
      },
      chipOver: over => {
        pointer.current.chip = over;
        report();
      },
      missed: () => select(null, ''),
      groundClick: e => {
        const pointerType = tapType(e);
        if (pointerType !== null) select(null, pointerType);
      },
    };
  }, []);
}

/**
 * Gives a light's shadow a new size. three (0.187) resizes the shadow map itself when mapSize changes (WebGLShadowMap calls
 * setSize); freeing the old map as well is harmless: three allocates one of the new size at the next render.
 */
function resizeShadow(shadow: THREE.LightShadow, size: number) {
  shadow.mapSize.set(size, size);
  shadow.map?.dispose();
  shadow.map = null;
}

/** The single warm sun; its shadow camera covers the campus and its neighbourhood. */
function Sun({ shadowMapSize }: { shadowMapSize: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    Object.assign(shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 10, far: SUN_DISTANCE * 2.2 });
    shadow.camera.updateProjectionMatrix();
  }, []);
  // A new size (the window crossed the phone breakpoint) is handed to the shadow; see resizeShadow.
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    resizeShadow(shadow, shadowMapSize);
  }, [shadowMapSize]);
  return (
    <directionalLight
      ref={light}
      position={SUN_POSITION}
      color={SUN_COLOR}
      intensity={SUN_INTENSITY}
      castShadow
      shadow-mapSize={[shadowMapSize, shadowMapSize]}
      shadow-bias={-0.0002}
      shadow-normalBias={0.8}
    />
  );
}

/** Keeps the fog at the same depth relative to the view as the camera zooms. */
function FogFollowsCamera() {
  useFrame(({ camera, scene, controls }) => {
    const fog = scene.fog;
    const target = (controls as MapControlsImpl | null)?.target;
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
 * Touch: one finger pans, two fingers pinch-zoom toward the fingers and pan, no rotation. A change of input kind
 * (a tablet docked to a mouse, devtools device mode) swaps the settings in place: the view stays where it is.
 */
function CameraControls({ target, bounds, coarse, onStart, onEnd }: ControlsProps) {
  const settings = useMemo(() => controlSettings(coarse), [coarse]);
  const keepOnMap = useCallback(
    (c: MapControlsImpl) => {
      const t = c.target;
      const x = THREE.MathUtils.clamp(t.x, bounds.minX - EDGE_MARGIN, bounds.maxX + EDGE_MARGIN);
      const z = THREE.MathUtils.clamp(t.z, bounds.minZ - EDGE_MARGIN, bounds.maxZ + EDGE_MARGIN);
      if (x === t.x && z === t.z) return;
      // Move the camera with the target so the view slides along the edge instead of turning.
      c.object.position.x += x - t.x;
      c.object.position.z += z - t.z;
      t.x = x;
      t.z = z;
    },
    [bounds],
  );
  return <MapControls target={target} settings={settings} onChange={keepOnMap} onStart={onStart} onEnd={onEnd} />;
}

interface RigProps {
  handle: Ref<CampusHandle> | undefined;
  start: CameraStart;
  bounds: Bounds;
  places: ReadonlyMap<string, Place>;
}

const focusPoint = new THREE.Vector3();
const focusMove = new THREE.Vector3();

/** Exposes the camera handle and runs its glides (the scene renders on demand, so each frame asks for the next). */
function CameraRig({ handle, start, bounds, places }: RigProps) {
  const controls = useThree(s => s.controls) as MapControlsImpl | null;
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);
  // Where the current glide is heading, and how fast it closes in (0: not gliding).
  const glide = useRef({ rate: 0, position: new THREE.Vector3(), target: new THREE.Vector3() });

  // Touching the map takes over from a glide.
  useLayoutEffect(() => {
    if (!controls) return;
    const stop = () => {
      glide.current.rate = 0;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useImperativeHandle(
    handle,
    () => ({
      resetView() {
        const g = glide.current;
        g.position.set(...start.position);
        g.target.set(...start.target);
        g.rate = RESET_RATE;
        invalidate();
      },
      focusBuilding(id, opts) {
        const place = places.get(id);
        if (!place || !controls) return;
        const g = glide.current;
        // Aim at the anchor as it will be once the building is open (its floors apart), since it is about to be.
        focusPoint.set(place.x, anchorHeight(place.height, place.floors, 1), place.z);
        focusShift(camera, controls.target, focusPoint, opts?.screenY ?? 0.5, focusMove);
        // Keep the goal on the map, as the controls would, so the glide can land.
        g.target.copy(controls.target).add(focusMove);
        g.target.x = THREE.MathUtils.clamp(g.target.x, bounds.minX - EDGE_MARGIN, bounds.maxX + EDGE_MARGIN);
        g.target.z = THREE.MathUtils.clamp(g.target.z, bounds.minZ - EDGE_MARGIN, bounds.maxZ + EDGE_MARGIN);
        g.position.copy(camera.position).add(focusMove.subVectors(g.target, controls.target));
        g.rate = FOCUS_RATE;
        invalidate();
      },
    }),
    [invalidate, start, places, bounds, controls, camera],
  );

  useFrame(({ camera }, delta) => {
    const g = glide.current;
    if (g.rate === 0 || !controls) return;
    const k = 1 - Math.exp(-g.rate * Math.min(delta, 0.1));
    camera.position.lerp(g.position, k);
    controls.target.lerp(g.target, k);
    if (camera.position.distanceToSquared(g.position) + controls.target.distanceToSquared(g.target) < 0.01) {
      camera.position.copy(g.position);
      controls.target.copy(g.target);
      g.rate = 0;
    }
    controls.update();
    invalidate(); // keep going until it lands (controls.update also asks for a frame via onChange; this covers the last one)
  }, -1); // with the controls' own update: the camera has moved before the anchors are read (priority 0)
  return null;
}

/** Reused every frame: the projected point, and the anchor handed to the store (which copies it). */
const projected = new THREE.Vector3();
const scratch: Anchor = { x: 0, y: 0, onScreen: false, behind: false };

interface TrackerProps {
  places: readonly Place[];
  motions: SpotMotions;
  pins: MarkerPins;
  anchors: AnchorStore;
  /** The building whose popup is open. */
  openId: string | null;
  /** The building whose pill stays put: the one with a hover preview open (never a pinned popup's). */
  heldId: string | null;
}

/**
 * The one per-frame pass over the study buildings, after the camera and the floor stacks have moved: projects each
 * building's anchor (its top-centre) onto the stage, records it in the anchor store, keeps the building's pill on it,
 * then flushes the store so the popup (and edge pointers) follow. Allocates nothing once every pill has been seen.
 * The open building's anchor is the top of its opened stack, where its floors are heading: its popup waits there for
 * them instead of chasing them up (and flipping sides on the way). Its pill is hidden meanwhile. During a hover
 * preview that pill is left where it was when the preview opened (no writes, `heldId`), so a pointer resting on it
 * keeps hovering the building: R3F only hit-tests again when the pointer moves, so a pill that slid out from under a
 * still pointer would end the hover, and the preview with it. A pinned popup's pill keeps following its building, and
 * lets the pointer through (CSS), so no invisible pill is left behind where the building was before a glide or pan.
 */
function AnchorTracker({ places, motions, pins, anchors, openId, heldId }: TrackerProps) {
  const written = useRef(new Map<string, PillWrite>());
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld(); // the controls moved it this frame; its matrices otherwise update only at render
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const explode = p.id === openId ? 1 : (motions.current.get(p.id)?.explode ?? 0);
      projected.set(p.x, anchorHeight(p.height, p.floors, explode), p.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = projected.z >= 0; // the camera looks down its -z axis
      projected.applyMatrix4(camera.projectionMatrix);
      anchors.setAnchor(p.id, anchorFromNdc(projected.x, projected.y, behind, size.width, size.height, scratch));
      const el = pins.current.get(p.id);
      const anchor = anchors.getAnchor(p.id);
      if (!el || !anchor || p.id === heldId) continue;
      let last = written.current.get(p.id);
      if (!last) written.current.set(p.id, (last = unwrittenPill()));
      placePill(el, anchor, size.width, size.height, last);
    }
    anchors.flush();
  });
  return null;
}

/** The 3D campus: ground, scenery, spot buildings with floor stacks and markers, lights and the map camera. */
export default function CampusCanvas({ campus, summaries, anchors, hoveredId, selectedId, pinned, phone, onHover, onSelect, onGoTo, ref }: CampusCanvasProps) {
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
  const labels = useMemo(() => new Map(markers.map(m => [m.id, m.label])), [markers]);
  const places = useMemo(
    () =>
      spots.map(({ id, building }): Place => {
        const [x, z] = centroid(building.ring);
        const summary = summaries.get(id);
        return { id, x, z, height: building.height, floors: summary?.multiFloor ? summary.floors.length : 1 };
      }),
    [spots, summaries],
  );
  const placeById = useMemo(() => new Map(places.map(p => [p.id, p])), [places]);
  const pins = useRef(new Map<string, HTMLElement>());
  const motions = useRef(new Map<string, SpotMotion>());
  const router = useRouter(onHover, onSelect);
  const coarse = useCoarsePointer();
  const stage = useRef<HTMLDivElement>(null);
  const budget = renderBudget(phone);
  useCursor(hoveredId !== null);

  return (
    // The stage is the one gesture surface: it is the Canvas's event source, so the 3D scene and the camera controls
    // listen here, and the marker overlay inside it is part of it (a pan or pinch can start on a pill).
    <div ref={stage} className="map-stage" onPointerDownCapture={router.pressed}>
      <Canvas
        style={CANVAS_STYLE}
        eventSource={stage as RefObject<HTMLElement>}
        events={stageEvents}
        dpr={budget.dpr}
        flat
        shadows="percentage"
        frameloop="demand"
        camera={camera}
        onPointerMissed={router.missed}
      >
        <color attach="background" args={[THEME.bg]} />
        <fog attach="fog" args={[THEME.bg, 1200, 3600]} />
        <hemisphereLight args={[SKY, BOUNCE, SKY_INTENSITY]} />
        <Sun shadowMapSize={budget.shadowMapSize} />
        <FogFollowsCamera />
        <CameraRig handle={ref} start={start} bounds={campus.bounds} places={placeById} />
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
            motions={motions}
          />
        ))}
        <AnchorTracker places={places} motions={motions} pins={pins} anchors={anchors} openId={selectedId} heldId={pinned || phone ? null : selectedId} />
      </Canvas>
      {/* Above the canvas and the edge pointers. Pills take pointer events but let gestures through (see useTap). */}
      <div className="spot-markers">
        {markers.map(({ key, id, label }) => (
          <SpotMarker
            key={key}
            id={id}
            label={label}
            active={hoveredId === id || selectedId === id}
            open={selectedId === id}
            covered={selectedId === id && !phone ? (pinned ? 'pinned' : 'preview') : null}
            handlers={router.handlers}
            pins={pins}
          />
        ))}
      </div>
      {/* Chips pointing to study buildings that are out of view, under the pills; also part of the gesture surface. */}
      <EdgePointers phone={phone} anchors={anchors} labels={labels} onGo={onGoTo} onOver={router.chipOver} />
    </div>
  );
}
