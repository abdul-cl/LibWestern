'use client';

import { type RefObject, useCallback } from 'react';
import type { Anchor } from '@/lib/map/anchors';
import type { MarkerLabel } from '@/lib/map/markers';
import type { SpotHandlers } from './SpotBuilding';
import { useTap } from './useTap';

// Markers are plain DOM in one overlay inside the map stage, above the canvas (not drei <Html>, which makes a React root per marker and
// unmounts it synchronously inside React's commit: an error per marker under StrictMode). The scene's anchor loop positions them.

/** Marker elements by building id, filled in by SpotMarker and positioned by placePill. */
export type MarkerPins = RefObject<Map<string, HTMLElement>>;

/** What placePill last wrote to a pin (Infinity: nothing yet, so the first frame always writes). */
export interface PillWrite {
  el: HTMLElement | null;
  x: number;
  y: number;
  shown: boolean;
}

export const unwrittenPill = (): PillWrite => ({ el: null, x: Infinity, y: Infinity, shown: false });

/** Pins further than this share of the stage beyond its edges are hidden (they also leave the tab order). */
const REACH = 0.15;

/**
 * Keeps a pin (a zero-size point at the tip of the pill's stem) on its building's anchor. Writes to the DOM only when the
 * pin moves or is shown or hidden.
 */
export function placePill(el: HTMLElement, a: Readonly<Anchor>, width: number, height: number, last: PillWrite): void {
  if (el !== last.el) {
    // A new element (remounted pill) starts hidden and unplaced, per the CSS.
    last.el = el;
    last.x = Infinity;
    last.y = Infinity;
    last.shown = false;
  }
  const shown = !a.behind && a.x >= -REACH * width && a.x <= (1 + REACH) * width && a.y >= -REACH * height && a.y <= (1 + REACH) * height;
  if (shown !== last.shown) {
    el.style.visibility = shown ? 'visible' : 'hidden';
    last.shown = shown;
  }
  if (Math.abs(a.x - last.x) > 0.1 || Math.abs(a.y - last.y) > 0.1) {
    el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`;
    last.x = a.x;
    last.y = a.y;
  }
}

interface Props {
  id: string;
  label: MarkerLabel;
  /** Hovered or open. */
  active: boolean;
  /** Its building is the chosen one. On phones its pill shows the name too (CSS). */
  open: boolean;
  /**
   * Its building's popup is showing (the popup carries the same facts), so the pill fades out. A hover preview's pill
   * stays where it was and still takes the pointer, so a pointer resting on it keeps the preview open; a pinned popup's
   * pill follows its building out of sight and lets the pointer through to the map. Null: no popup for it.
   */
  covered: 'preview' | 'pinned' | null;
  handlers: SpotHandlers;
  pins: MarkerPins;
}

/** Always-on pill above a spot building: its name and best seat chance (a dash until live data arrives). Hover or click it like the building itself. */
export default function SpotMarker({ id, label, active, open, covered, handlers, pins }: Props) {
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

  // The map controls capture the pointer on the stage at pointerdown, so the pill never gets the pointerup and cannot
  // rely on its click: useTap detects the tap (and stops the click that follows from reaching the scene).
  const onPointerDown = useTap(pointerType => handlers.markerTap(id, pointerType));

  const { name, percent, color } = label;
  return (
    <div ref={register} className={`spot-pin${active ? ' is-active' : ''}${open ? ' is-open' : ''}${covered ? ' is-covered' : ''}${covered === 'pinned' ? ' is-pinned' : ''}`}>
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
          // Keyboard activation only (detail 0). A pointer tap was handled by useTap, whose capture-phase guard also
          // swallowed the click after it: a stopPropagation here could not, as R3F's native listener on the stage
          // has already read the click by the time React's onClick runs.
          if (e.detail === 0) handlers.markerTap(id, 'keyboard');
        }}
      >
        <span className="spot-marker__dot" style={{ background: color }} />
        <span className="spot-marker__name">{name}</span>
        <span className="spot-marker__pct" data-empty={percent === '—' ? '1' : undefined}>
          {percent}
        </span>
      </button>
    </div>
  );
}
