'use client';

import { invalidate } from '@react-three/fiber';
import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type Anchor, type Box, boxAbove, LABEL_DOT_PX, onPixel } from '@/lib/map/anchors';
import type { LabelBox } from '@/lib/map/declutter';
import Lock from '@/components/study/Lock';
import type { MarkerLabel } from '@/lib/map/markers';
import type { SpotHandlers } from './SpotBuilding';
import { useTap } from './useTap';

// Labels are plain DOM in one overlay inside the map stage, above the canvas (not drei <Html>, which makes a React root
// per marker and unmounts it synchronously inside React's commit: an error per marker under StrictMode). The scene's
// anchor loop (AnchorTracker) positions them and decides which show in full.

/** The labels' pins by building id, filled in by SpotMarker. A pin is a zero-size point at the foot of its label's stem. */
export type MarkerPins = RefObject<Map<string, HTMLElement>>;

/** What the anchor loop needs to know of each label, kept by its SpotMarker beside the pin (the canvas passes on no more). */
const boxes = new WeakMap<HTMLElement, LabelBox>();

/** The label on `pin`; undefined until it has been laid out. */
export function labelBoxOf(pin: HTMLElement): LabelBox | undefined {
  return boxes.get(pin);
}

const dot: Box = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * Whether a building has a label on a `width` x `height` map: there is room for the whole of the dot that a label shrinks
 * to near an edge. An edge pointer stands in for the label otherwise.
 */
export function hasLabel(a: Readonly<Anchor>, width: number, height: number): boolean {
  boxAbove(a, LABEL_DOT_PX, LABEL_DOT_PX, dot);
  return !a.behind && dot.left >= 0 && dot.right <= width && dot.top >= 0 && dot.bottom <= height;
}

/** The anchor a pin was last given, and what was written to it (NaN: nothing yet). */
interface PinWrite {
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  shown: boolean;
}

const writes = new WeakMap<HTMLElement, PinWrite>();

/** Below this many px a frame a pin is coming to rest. */
const SETTLING_PX = 0.05;

/**
 * Keeps a pin on its building's anchor, and hides it while the building has no label (see hasLabel). A moving pin follows
 * exactly; one coming to rest sits on a whole pixel, where its text is sharp. Writes to the DOM only what changes.
 */
export function placePin(pin: HTMLElement, a: Readonly<Anchor>, width: number, height: number): void {
  let last = writes.get(pin);
  if (!last) writes.set(pin, (last = { anchorX: NaN, anchorY: NaN, x: NaN, y: NaN, shown: false }));
  const moving = Math.abs(a.x - last.anchorX) > SETTLING_PX || Math.abs(a.y - last.anchorY) > SETTLING_PX;
  last.anchorX = a.x;
  last.anchorY = a.y;
  const shown = hasLabel(a, width, height);
  if (shown !== last.shown) {
    pin.style.visibility = shown ? 'visible' : 'hidden';
    last.shown = shown;
  }
  if (!shown) return;
  const x = moving ? a.x : onPixel(a.x);
  const y = moving ? a.y : onPixel(a.y);
  if (x === last.x && y === last.y) return;
  pin.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  last.x = x;
  last.y = y;
}

interface Props {
  id: string;
  label: MarkerLabel;
  /** Hovered or open. */
  active: boolean;
  /** Its building is the chosen one. On phones its label shows the name too (CSS). */
  open: boolean;
  /**
   * Its building's popup is showing (the popup carries the same facts), so the label fades out. A hover preview's label
   * stays where it was and still takes the pointer, so a pointer resting on it keeps the preview open; a pinned popup's
   * label follows its building out of sight and lets the pointer through to the map. Null: no popup for it.
   */
  covered: 'preview' | 'pinned' | null;
  handlers: SpotHandlers;
  pins: MarkerPins;
}

/** A study building's label: status dot, name and best seat chance on a small plate. Hover or click it like the building itself. */
export default function SpotMarker({ id, label, active, open, covered, handlers, pins }: Props) {
  const pin = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const plate = useRef<HTMLSpanElement>(null);
  const box = useRef<LabelBox>({ x: 0, y: 0, w: 0, h: 0, open: false, pointed: false, chance: -1, seats: 0, form: 'full' });
  const over = useRef(false);
  const [focused, setFocused] = useState(false);

  useLayoutEffect(() => {
    const el = pin.current;
    if (!el) return;
    const registry = pins.current;
    registry.set(id, el);
    return () => {
      if (registry.get(id) === el) registry.delete(id);
    };
  }, [pins, id]);

  // The plate's size follows its text, the layout and the font; labels.css keeps it laid out at full size while only the
  // dot shows. Measured here first, as an observer says nothing about a plate that starts out empty (a phone's, without
  // an estimate). The scene draws on demand, so a change asks for a frame, in which the anchor loop lays the labels out.
  useLayoutEffect(() => {
    const el = pin.current;
    const measured = plate.current;
    if (!el || !measured) return;
    const mine = box.current;
    const measure = () => {
      mine.w = measured.offsetWidth;
      mine.h = measured.offsetHeight;
    };
    measure();
    boxes.set(el, mine);
    const sizes = new ResizeObserver(() => {
      measure();
      invalidate();
    });
    sizes.observe(measured);
    return () => sizes.disconnect();
  }, []);

  const { chance, seats } = label;
  useLayoutEffect(() => {
    Object.assign(box.current, { open, pointed: active || focused, chance, seats });
    invalidate();
  }, [open, active, focused, chance, seats]);

  // The browser sends no pointerleave for a label that goes away under the pointer.
  useEffect(
    () => () => {
      if (over.current) handlers.markerOut(id);
    },
    [handlers, id],
  );

  // The map controls capture the pointer on the stage at pointerdown, so the label never gets the pointerup and cannot
  // rely on its click: useTap detects the tap (and stops the click that follows from reaching the scene).
  const onPointerDown = useTap(button, pointerType => handlers.markerTap(id, pointerType));

  return (
    <div
      ref={pin}
      className={`spot-pin${active ? ' is-active' : ''}${open ? ' is-open' : ''}${covered ? ' is-covered' : ''}${covered === 'pinned' ? ' is-pinned' : ''}`}
      style={{ '--status': label.color } as CSSProperties}
    >
      <button
        ref={button}
        type="button"
        className="spot-marker"
        data-building={id}
        aria-label={label.spoken}
        aria-current={open ? 'true' : undefined}
        onPointerEnter={e => {
          if (e.pointerType === 'touch') return;
          over.current = true;
          handlers.markerOver(id);
        }}
        onPointerLeave={e => {
          if (e.pointerType === 'touch') return;
          over.current = false;
          handlers.markerOut(id);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPointerDown={onPointerDown}
        onClick={e => {
          // Keyboard activation only (detail 0). A pointer tap was handled by useTap, whose capture-phase guard also
          // swallowed the click after it: a stopPropagation here could not, as R3F's native listener on the stage
          // has already read the click by the time React's onClick runs.
          if (e.detail === 0) handlers.markerTap(id, 'keyboard');
        }}
      >
        <span ref={plate} className="spot-marker__plate" data-empty={label.percent === null && !label.locked ? '' : undefined}>
          <span className="spot-marker__dot" />
          <span className="spot-marker__name">{label.name}</span>
          {label.locked ? <Lock /> : label.percent === null ? null : <span className="spot-marker__pct">{label.percent}</span>}
        </span>
      </button>
    </div>
  );
}
