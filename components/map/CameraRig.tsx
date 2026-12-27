'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { anchorHeight } from '@/lib/map/anchors';
import { angleTo, type FloorBox, type FloorView, floorView, type FreeArea } from '@/lib/floors/view';
import { controlSettings, MAP_DISTANCE } from '@/lib/map/controls';
import { focusShift } from '@/lib/map/focus';
import { CAMERA_FOV, type CameraStart, cameraStart } from '@/lib/map/geometry';
import type { CampusData, XZ } from '@/lib/map/types';
import { CAMERA_EASE_MS, easeStep, opening, stepBack } from '@/lib/opening';
import type { Area } from './frameControls';
import { FLIGHT_RATE, glideLeft } from './glide';
import MapControls, { type MapControlsImpl } from './MapControls';
import { MAX_STEP } from './motion';
import type { Place } from './useStudyBuildings';

/** What the rest of the app can ask of the camera. */
export interface CampusHandle {
  /** Glides back to the opening view, or, with a floor open, to all of that floor. */
  resetView(): void;
  /** Glides back to the opening view. With a floor open, which has to close then, the camera goes there from the floor. */
  goHome(): void;
  /**
   * Glides the map (camera and target together, keeping distance and angles) so building `id`'s anchor, at its opened
   * height, ends at the horizontal centre and `screenY` (a fraction of the stage height; default 0.5) down. ~450 ms.
   */
  focusBuilding(id: string, opts?: { screenY?: number }): void;
  /** The free part of the map has changed: fits the open floor in it again, unless the reader has moved it. */
  refitFloor(): void;
}

/** A floor to look at. Its `outline` is the part it opens on. */
export interface FloorShot extends FloorBox {
  /** All of it: how far out and to the side it can be looked at. */
  whole: readonly XZ[];
  /** Which way its walls run (degrees, see lib/floors/types). */
  turn: number;
  /** The part of the map nothing lies over, measured when asked. */
  free(): FreeArea;
}

type Bounds = CampusData['bounds'];

/** How far past the campus edge the camera target may go (m), so panning near the edge does not feel stuck. */
const EDGE_MARGIN = 150;
/** Camera glides close in on their goal at these rates (1/s): reset view about 500 ms to settle, focus about 450 ms. */
const RESET_RATE = 13;
const FOCUS_RATE = 14.5;
/** With a floor open, the nearest the camera comes to it (m), how much farther out than all of it, and how far past its edge. */
const FLOOR_NEAREST = 14;
const FLOOR_OUT = 1.5;
const FLOOR_MARGIN = 3;
/** With reduced motion a glide is a cut: at this rate its first frame lands it. */
const CUT_RATE = 1e6;
const glideRate = (rate: number): number => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? CUT_RATE : rate);

/**
 * The opening view, with Weldon `screenY` (a fraction of the stage height) down: `start` is where Reset view returns to, and the
 * Canvas's camera is placed there with its `target`. They are placed once. If `screenY` changes (a phone is turned), only
 * `start` follows, so the view does not jump.
 */
export function useOpeningView(bounds: Bounds, screenY: number) {
  const start = useMemo(() => cameraStart(bounds, screenY), [bounds, screenY]);
  const [first] = useState(start);
  const camera = useMemo(() => ({ position: first.position, fov: CAMERA_FOV, near: 3, far: 9000 }), [first]);
  return { start, camera, target: first.target };
}

interface ControlsProps {
  /** Where the camera looks at first. */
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
export function CameraControls({ target, bounds, coarse, onStart, onEnd }: ControlsProps) {
  const settings = useMemo(() => controlSettings(coarse), [coarse]);
  const keepOnMap = useCallback(
    (c: MapControlsImpl) => {
      const t = c.target;
      const [on, margin] = c.area ? [c.area, FLOOR_MARGIN] : [bounds, EDGE_MARGIN];
      const x = THREE.MathUtils.clamp(t.x, on.minX - margin, on.maxX + margin);
      const z = THREE.MathUtils.clamp(t.z, on.minZ - margin, on.maxZ + margin);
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
  /** The open floor: the camera flies to it, stays over it, and goes back to where the map was when it closes. */
  floor?: FloorShot | null;
}

const focusPoint = new THREE.Vector3();
const focusMove = new THREE.Vector3();
const way = new THREE.Vector3();
const from = new THREE.Spherical();
const to = new THREE.Spherical();

/**
 * What is moving the camera: nothing, a glide, a flight to a floor or back, or the opening, which has it wait a little
 * farther back and then eases it in.
 */
type Motion = 'none' | 'glide' | 'flight' | 'waiting' | 'opening';

interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

/**
 * Takes the camera the share `k` of what is left of its way to `goal`. It turns, tilts and closes in as it goes: a straight
 * line would seem to stand still and then rush in at the end.
 */
function fly(camera: THREE.Camera, target: THREE.Vector3, goal: Pose, k: number): void {
  from.setFromVector3(way.subVectors(camera.position, target));
  to.setFromVector3(way.subVectors(goal.position, goal.target));
  from.theta += angleTo(from.theta, to.theta) * k;
  from.phi += (to.phi - from.phi) * k;
  from.radius *= (to.radius / from.radius) ** k;
  target.lerp(goal.target, k);
  camera.position.setFromSpherical(from).add(target);
}

const pose = (): Pose => ({ position: new THREE.Vector3(), target: new THREE.Vector3() });

function boxOf(outline: readonly XZ[]): Area {
  const [xs, zs] = [outline.map(p => p[0]), outline.map(p => p[1])];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/**
 * How far the controls let the camera go: over the campus, or over a floor whose whole is `distance` away. In flight it goes
 * where it has to, and a drag has to wait: half way there is nowhere to be.
 */
function setReach(controls: MapControlsImpl, flying: boolean, floor: { area: Area; distance: number } | null): void {
  controls.enabled = !flying;
  controls.area = floor?.area ?? null;
  controls.minDistance = flying ? 0 : floor ? FLOOR_NEAREST : MAP_DISTANCE.min;
  controls.maxDistance = flying ? Infinity : floor ? floor.distance * FLOOR_OUT : MAP_DISTANCE.max;
}

/** Calls `fn` once the scene has been drawn for the first time. */
function useFirstDraw(fn: () => void) {
  const frames = useRef(0);
  useFrame(({ invalidate }) => {
    if (frames.current === 2) return;
    frames.current += 1;
    // A frame's callbacks run before it is drawn: the second frame is the first that comes after a drawn one.
    if (frames.current === 2) fn();
    else invalidate();
  }, -1);
}

/**
 * Exposes the camera handle, runs its glides and brings the camera in for the opening (the scene renders on demand, so each frame
 * asks for the next). It goes before CameraControls: both run at the same frame priority, in the order they mount, and a glide
 * moves the camera first.
 */
export default function CameraRig({ handle, start, bounds, places, floor = null }: RigProps) {
  const controls = useThree(s => s.controls) as MapControlsImpl | null;
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);
  // What is moving the camera, and where to. A glide has run for `time` s at `rate` (1/s); the opening lands in `left` s.
  const glide = useRef({ motion: 'none' as Motion, rate: 0, time: 0, left: 0, ...pose() });
  // The floor the camera is over: how far out all of it is, whether the reader has moved since, and where the map was before.
  const over = useRef<{ shot: FloorShot; area: Area; distance: number; moved: boolean; home: Pose } | null>(null);

  // Touching the map takes over, also while the camera still waits for the opening.
  useLayoutEffect(() => {
    if (!controls) return;
    const stop = () => {
      glide.current.motion = 'none';
      if (over.current) over.current.moved = true;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  // The opening starts from a little farther back. Nobody sees the step: the map is not shown until it has been drawn once.
  useLayoutEffect(() => {
    if (!controls || !opening.willEase()) return;
    camera.position.set(...stepBack(start));
    controls.target.set(...start.target);
    glide.current.motion = 'waiting';
  }, [camera, controls, start]);

  /** Sets off for the goal that is now in `glide`. */
  const setOff = useCallback(
    (motion: 'glide' | 'flight', rate: number) => {
      Object.assign(glide.current, { motion, rate: glideRate(rate), time: 0 });
      invalidate();
    },
    [invalidate],
  );
  /** Flies to the open floor. */
  const fitFloor = useCallback(() => {
    const g = glide.current;
    const o = over.current;
    if (!o || !controls || !(camera instanceof THREE.PerspectiveCamera)) return;
    way.subVectors(controls.target, camera.position);
    const view = (outline: readonly XZ[]): FloorView => floorView({ ...o.shot, outline }, o.shot.turn, Math.atan2(way.x, -way.z), camera, o.shot.free());
    const all = view(o.shot.whole);
    o.distance = g.position.set(...all.position).distanceTo(g.target.set(...all.target));
    const part = view(o.shot.outline);
    g.position.set(...part.position);
    g.target.set(...part.target);
    o.moved = false;
    setOff('flight', FLIGHT_RATE);
  }, [camera, controls, setOff]);

  /** Heads for the opening view, or has the open floor lead back there. */
  const goHome = useCallback(() => {
    const g = glide.current;
    const goal = over.current?.home ?? g;
    goal.position.set(...start.position);
    goal.target.set(...start.target);
    if (over.current) return;
    if (g.motion === 'flight') setOff('flight', FLIGHT_RATE);
    else setOff('glide', RESET_RATE);
  }, [start, setOff]);

  const width = useThree(s => s.size.width);
  const height = useThree(s => s.size.height);
  useEffect(() => {
    const g = glide.current;
    if (!controls) return;
    if (floor) {
      let home = over.current?.home;
      if (!home) {
        // Where the map is, or was on its way to.
        home = pose();
        const waits = g.motion === 'waiting';
        home.position.copy(g.motion === 'none' ? camera.position : g.position);
        home.target.copy(g.motion === 'none' ? controls.target : g.target);
        if (waits) {
          home.position.set(...start.position);
          home.target.set(...start.target);
        }
      }
      over.current = { shot: floor, area: boxOf(floor.whole), distance: 0, moved: false, home };
      fitFloor();
    } else if (over.current) {
      g.position.copy(over.current.home.position);
      g.target.copy(over.current.home.target);
      over.current = null;
      setOff('flight', FLIGHT_RATE);
    }
  }, [floor, controls, camera, start, fitFloor, setOff]);
  // The window has another size: what fitted may not any more.
  const fitted = useRef({ width, height });
  useEffect(() => {
    if (fitted.current.width === width && fitted.current.height === height) return;
    fitted.current = { width, height };
    fitFloor();
  }, [width, height, fitFloor]);

  useImperativeHandle(
    handle,
    () => ({
      resetView() {
        if (over.current) fitFloor();
        else goHome();
      },
      goHome,
      focusBuilding(id, opts) {
        const place = places.get(id);
        if (!place || !controls) return;
        // From over a floor, which is about to close or has just closed, it goes there from where the map was.
        const home = over.current?.home ?? (glide.current.motion === 'flight' ? glide.current : null);
        const at = home ?? { position: camera.position, target: controls.target };
        const eye = home ? camera.clone() : camera;
        if (home) {
          eye.position.copy(home.position);
          eye.lookAt(home.target);
        }
        // Aim at the anchor as it will be once the building is open (its floors apart), since it is about to be.
        focusPoint.set(place.x, anchorHeight(place.height, place.floors, 1), place.z);
        focusShift(eye, at.target, focusPoint, opts?.screenY ?? 0.5, focusMove);
        // Keep the goal on the map, as the controls would, so the glide can land.
        const goal = home ?? glide.current;
        focusMove.x = THREE.MathUtils.clamp(at.target.x + focusMove.x, bounds.minX - EDGE_MARGIN, bounds.maxX + EDGE_MARGIN) - at.target.x;
        focusMove.z = THREE.MathUtils.clamp(at.target.z + focusMove.z, bounds.minZ - EDGE_MARGIN, bounds.maxZ + EDGE_MARGIN) - at.target.z;
        goal.position.copy(at.position).add(focusMove);
        goal.target.copy(at.target).add(focusMove);
        if (!home) setOff('glide', FOCUS_RATE);
      },
      refitFloor() {
        if (over.current && !over.current.moved) fitFloor();
      },
    }),
    [places, bounds, controls, camera, fitFloor, goHome, setOff],
  );

  useFrame(({ camera, events }, delta) => {
    const g = glide.current;
    if (!controls) return;
    const flying = g.motion === 'flight';
    setReach(controls, flying, flying ? null : over.current);
    if (g.motion === 'none' || g.motion === 'waiting') return;
    const dt = Math.min(delta, g.motion === 'opening' ? 0.1 : MAX_STEP);
    const k = g.motion === 'opening' ? easeStep(g.left, dt) : 1 - glideLeft(g.rate * (g.time + dt)) / glideLeft(g.rate * g.time);
    g.left -= dt;
    g.time += dt;
    if (g.motion === 'opening') {
      camera.position.lerp(g.position, k);
      controls.target.lerp(g.target, k);
    } else fly(camera, controls.target, g, k);
    if (camera.position.distanceToSquared(g.position) + controls.target.distanceToSquared(g.target) < 0.01) {
      camera.position.copy(g.position);
      controls.target.copy(g.target);
      g.motion = 'none';
    }
    controls.update();
    if (g.motion === 'none') {
      // The map has moved under a pointer that may have kept still: what is under it now is what it points at.
      camera.updateMatrixWorld();
      if ((events.connected as Element | undefined)?.matches(':hover')) events.update?.();
    }
    invalidate(); // keep going until it lands (controls.update also asks for a frame via onChange; this covers the last one)
  }, -1); // with the controls' own update: the camera has moved before the anchors are read (priority 0)

  // Below the glide, so the ease starts with the next frame's time: the first one's is long, and would skip a third of the way.
  useFirstDraw(() => {
    const g = glide.current;
    const eases = opening.ready(() => {
      if (g.motion === 'opening') g.motion = 'none';
    });
    if (g.motion !== 'waiting') return; // a drag or a chosen place has the camera by now, or it never stepped back
    g.position.set(...start.position);
    g.target.set(...start.target);
    g.motion = 'opening';
    g.left = eases ? CAMERA_EASE_MS / 1000 : 0; // 0 lands on the next frame: reduced motion was switched on while it waited
    invalidate();
  });
  return null;
}
