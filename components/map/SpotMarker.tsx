'use client';

import { useFrame } from '@react-three/fiber';
import { type RefObject, useCallback, useRef } from 'react';
import * as THREE from 'three';
import type { MarkerLabel } from '@/lib/map/markers';
import type { SpotHandlers, SpotMotion } from './SpotBuilding';
import { useTap } from './useTap';

// Markers are plain DOM in one overlay inside the map stage, above the canvas (not drei <Html>, which makes a React root per marker and
// unmounts it synchronously inside React's commit: an error per marker under StrictMode). The 3D side positions them.

/** Marker elements by building id, filled in by SpotMarker and read by useMarkerPin. */
export type MarkerPins = RefObject<Map<string, HTMLElement>>;

/** Metres between the top of the building and the tip of the marker's stem. */
const GAP = 3;
/** Markers whose tip is further out than this (in normalized screen units, the edges are at 1) are hidden. */
const OFFSCREEN = 1.3;
const point = new THREE.Vector3();

/**
 * Inside the canvas: keeps building `id`'s marker over its roof (x, z at the given height), riding the floor stack up
 * as it opens. Writes to the DOM only when the marker moves or crosses behind the camera.
 */
export function useMarkerPin(pins: MarkerPins, id: string, x: number, z: number, base: number, lift: number, motion: RefObject<SpotMotion>) {
  // Last values written to the element (Infinity: nothing written yet, so the first frame always writes).
  const last = useRef<{ el: HTMLElement | null; x: number; y: number; shown: boolean }>({ el: null, x: Infinity, y: Infinity, shown: false });
  useFrame(({ camera, size }) => {
    const el = pins.current.get(id);
    if (!el) return;
    const l = last.current;
    if (el !== l.el) Object.assign(l, { el, x: Infinity, y: Infinity, shown: false });
    camera.updateMatrixWorld(); // the controls moved it this frame; its matrices otherwise update only at render
    point.set(x, base + GAP + lift * motion.current.explode, z).project(camera);
    // In front of the camera (z <= 1) and on screen, give or take a pill's width; hidden pills also leave the tab order.
    const shown = point.z <= 1 && Math.abs(point.x) <= OFFSCREEN && Math.abs(point.y) <= OFFSCREEN;
    if (shown !== l.shown) {
      el.style.visibility = shown ? 'visible' : 'hidden';
      l.shown = shown;
    }
    const px = ((point.x + 1) / 2) * size.width;
    const py = ((1 - point.y) / 2) * size.height;
    if (Math.abs(px - l.x) > 0.1 || Math.abs(py - l.y) > 0.1) {
      el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      l.x = px;
      l.y = py;
    }
  }, -1);
}

interface Props {
  id: string;
  label: MarkerLabel;
  /** Hovered or selected. */
  active: boolean;
  handlers: SpotHandlers;
  pins: MarkerPins;
}

/** Always-on pill above a spot building: its name and best seat chance (a dash until live data arrives). Hover or click it like the building itself. */
export default function SpotMarker({ id, label, active, handlers, pins }: Props) {
  const register = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      pins.current.set(id, el);
      return () => {
        if (pins.current.get(id) === el) pins.current.delete(id);
      };
    },
    [pins, id],
  );

  // The map controls capture the pointer on the stage, so the pill's own click may never fire: taps are detected here.
  const onPointerDown = useTap(() => handlers.markerTap(id));

  const { name, percent, color } = label;
  return (
    <div ref={register} className={active ? 'spot-pin is-active' : 'spot-pin'}>
      <button
        type="button"
        className="spot-marker"
        title={name}
        aria-label={percent === '—' ? `${name}, no seat estimate` : `${name}, ${percent} seat chance`}
        onPointerEnter={e => {
          if (e.pointerType !== 'touch') handlers.markerOver(id);
        }}
        onPointerLeave={e => {
          if (e.pointerType !== 'touch') handlers.markerOut(id);
        }}
        onPointerDown={onPointerDown}
        onClick={e => {
          e.stopPropagation(); // so the stage's click handling does not also pick the building behind the pill
          if (e.detail === 0) handlers.markerTap(id); // keyboard activation; pointer taps are handled by onPointerDown
        }}
      >
        <span className="spot-marker__dot" style={{ background: color }} />
        <span className="spot-marker__name">{name}</span>
        <span className="spot-marker__pct">{percent}</span>
      </button>
    </div>
  );
}
