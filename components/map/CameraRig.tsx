'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type Ref, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { anchorHeight } from '@/lib/map/anchors';
import { controlSettings } from '@/lib/map/controls';
import { focusShift } from '@/lib/map/focus';
import { type CameraStart, cameraStart } from '@/lib/map/geometry';
import type { CampusData } from '@/lib/map/types';
import MapControls, { type MapControlsImpl } from './MapControls';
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
const RESET_RATE = 9;
const FOCUS_RATE = 10;

/** The opening view: where the camera starts and Reset view returns to, and the Canvas's camera placed there. */
export function useOpeningView(bounds: Bounds) {
  const start = useMemo(() => cameraStart(bounds), [bounds]);
  const camera = useMemo(() => ({ position: start.position, fov: 40, near: 3, far: 9000 }), [start]);
  return { start, camera };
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

/**
 * Exposes the camera handle and runs its glides (the scene renders on demand, so each frame asks for the next). It goes
 * before CameraControls: both run at the same frame priority, in the order they mount, and a glide moves the camera first.
 */
export default function CameraRig({ handle, start, bounds, places }: RigProps) {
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
