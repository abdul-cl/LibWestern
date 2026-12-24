'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type Ref, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { anchorHeight } from '@/lib/map/anchors';
import { controlSettings } from '@/lib/map/controls';
import { focusShift } from '@/lib/map/focus';
import { CAMERA_FOV, type CameraStart, cameraStart } from '@/lib/map/geometry';
import type { CampusData } from '@/lib/map/types';
import { CAMERA_EASE_MS, easeStep, opening, stepBack } from '@/lib/opening';
import MapControls, { type MapControlsImpl } from './MapControls';
import { MAX_STEP } from './motion';
import type { Place } from './useStudyBuildings';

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

type Bounds = CampusData['bounds'];

/** How far past the campus edge the camera target may go (m), so panning near the edge does not feel stuck. */
const EDGE_MARGIN = 150;
/** Camera glides close in on their goal at these rates (1/s): reset view about 500 ms to settle, focus about 450 ms. */
const RESET_RATE = 13;
const FOCUS_RATE = 14.5;
/** The share of a glide that is left at `x`, its rate times how long it has run (s): it sets off gently, then closes in like a damped spring. */
const glideLeft = (x: number): number => (1 + x) * Math.exp(-x);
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

/** What is moving the camera: nothing, a glide, or the opening, which has it wait a little farther back and then eases it in. */
type Motion = 'none' | 'glide' | 'waiting' | 'opening';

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
export default function CameraRig({ handle, start, bounds, places }: RigProps) {
  const controls = useThree(s => s.controls) as MapControlsImpl | null;
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);
  // What is moving the camera, and where to. A glide has run for `time` s at `rate` (1/s); the opening lands in `left` s.
  const glide = useRef({ motion: 'none' as Motion, rate: 0, time: 0, left: 0, position: new THREE.Vector3(), target: new THREE.Vector3() });

  // Touching the map takes over, also while the camera still waits for the opening.
  useLayoutEffect(() => {
    if (!controls) return;
    const stop = () => {
      glide.current.motion = 'none';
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

  useImperativeHandle(
    handle,
    () => ({
      resetView() {
        const g = glide.current;
        g.position.set(...start.position);
        g.target.set(...start.target);
        g.motion = 'glide';
        g.rate = glideRate(RESET_RATE);
        g.time = 0;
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
        g.motion = 'glide';
        g.rate = glideRate(FOCUS_RATE);
        g.time = 0;
        invalidate();
      },
    }),
    [invalidate, start, places, bounds, controls, camera],
  );

  useFrame(({ camera }, delta) => {
    const g = glide.current;
    if (!controls || g.motion === 'none' || g.motion === 'waiting') return;
    const dt = Math.min(delta, g.motion === 'opening' ? 0.1 : MAX_STEP);
    const k = g.motion === 'opening' ? easeStep(g.left, dt) : 1 - glideLeft(g.rate * (g.time + dt)) / glideLeft(g.rate * g.time);
    g.left -= dt;
    g.time += dt;
    camera.position.lerp(g.position, k);
    controls.target.lerp(g.target, k);
    if (camera.position.distanceToSquared(g.position) + controls.target.distanceToSquared(g.target) < 0.01) {
      camera.position.copy(g.position);
      controls.target.copy(g.target);
      g.motion = 'none';
    }
    controls.update();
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
