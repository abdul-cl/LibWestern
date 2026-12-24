'use client';

import { type CSSProperties, type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { type Anchor, type AnchorStore, type Box, isNear, onPixel } from '@/lib/map/anchors';
import { COMPACT_WIDTH, type EdgeInput, type EdgeOptions, type EdgePointer, createEdgeScratch, edgePointersInto, maxEdgeChips } from '@/lib/map/edges';
import type { MarkerLabel } from '@/lib/map/markers';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import { CONTROLS_STRIP_PX, PEEK_PX } from '@/lib/mobile/layout';
import { coverControls, coversOf } from './covers';
import { hasLabel } from './SpotMarker';
import { useTap } from './useTap';

// Pointers to study buildings that are out of view: small chips round the rim of the map. Plain DOM inside the map stage
// (like the labels), so a pan or pinch that starts on one still moves the map; the scene's anchor loop drives them through
// the anchor store, and they write to the DOM only when something changed (no React render per frame).

/** On phones the view ends a strip above the sheet, so chips float clear of Reset view and the attribution. */
const PHONE_VIEW: CSSProperties = { bottom: `calc(var(--sheet-visible, ${PEEK_PX}px) + ${CONTROLS_STRIP_PX}px)` };

/** The size of a finger's tap area (px), as in labels.css. */
const TAP_PX = 44;

/** Smaller turns (radians) of the arrow are not worth a write: a third of a degree. */
const TURN_RAD = 0.005;

interface ChipElements {
  /** A zero-size point on the rim, which the chip hangs from. */
  pin: HTMLElement;
  button: HTMLElement;
  arrow: SVGSVGElement;
  text: HTMLElement;
}

/** A building's chip: its elements, its place in the layout, and what was last written to it (NaN or empty: nothing yet). */
export interface Chip extends ChipElements {
  input: EdgeInput;
  /** The last layout in which it led a pointer. */
  round: number;
  shown: boolean;
  /** Something lies over it, or over part of it: it fades out meanwhile. */
  covered: boolean;
  x: number;
  y: number;
  angle: number;
  label: MarkerLabel | null;
  /** The buildings it stands for. */
  ids: string[];
}

export function createChip(id: string, elements: ChipElements): Chip {
  return { ...elements, input: { id, x: 0, y: 0, behind: false }, round: 0, shown: false, covered: false, x: NaN, y: NaN, angle: NaN, label: null, ids: [] };
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export interface ChipLayer {
  /** New labels, or another kind of screen: reads the chips' sizes again and lays them out. */
  set(labels: ReadonlyMap<string, MarkerLabel>, phone: boolean, touch: boolean): void;
  /** The font changed. */
  remeasure(): void;
  /** The view changed size. */
  resize(): void;
  /** The buildings moved. */
  update(): void;
  /** What lies over the map changed. */
  cover(): void;
}

const NONE: EdgePointer[] = [];

/**
 * Lays out the chips in `view`: one per study building, shown only while it leads a pointer (see lib/map/edges).
 * `chips` holds those that are mounted. Each layout also goes to the anchor store, with whatever else lies over the map
 * (see covers), for the labels to keep clear of.
 * `onHide` hears of every chip that goes.
 */
export function createChipLayer(view: HTMLElement, chips: ReadonlyMap<string, Chip>, anchors: AnchorStore, onHide: (id: string) => void): ChipLayer {
  // The view, in stage px, and the size of the stage it sits in.
  const box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  const stage = { width: 0, height: 0 };
  /**
   * Where the map in sight ends. On phones the sheet covers the rest, and the view ends a strip above it: a building in
   * that strip is in sight and needs no chip, though chips keep out of it.
   */
  const sightBottom = () => (phone ? box.bottom + CONTROLS_STRIP_PX : Infinity);
  let labels: ReadonlyMap<string, MarkerLabel> = new Map();
  let phone = false;
  let compact = false;
  let pointers = NONE;
  let round = 0;
  const covers = coversOf(anchors);
  // Reused between layouts.
  const rim: Readonly<Box>[] = [];
  const inputs: EdgeInput[] = [];
  const scratch = createEdgeScratch();
  const opts: EdgeOptions = {};

  /** Reads where the view is. True if the chips became compact, or no longer are. */
  const readView = (): boolean => {
    box.left = view.offsetLeft;
    box.top = view.offsetTop;
    box.right = box.left + view.clientWidth;
    box.bottom = box.top + view.clientHeight;
    stage.width = view.offsetParent?.clientWidth ?? 0;
    stage.height = view.offsetParent?.clientHeight ?? 0;
    const small = stage.width < COMPACT_WIDTH;
    if (small === compact) return false;
    compact = small;
    view.classList.toggle('is-compact', small);
    return true;
  };

  /** The layout takes a point inside the view for one in sight. One too near an edge for a label goes just past that edge. */
  const moveOut = (p: EdgeInput) => {
    const left = p.x - box.left;
    const right = box.right - p.x;
    const top = p.y - box.top;
    if (left < 0 || right < 0 || top < 0 || p.y > box.bottom) return;
    if (top < Math.min(left, right)) p.y = box.top - 1;
    else p.x = left < right ? box.left - 1 : box.right + 1;
  };

  const collect = (id: string, a: Readonly<Anchor>) => {
    const input = chips.get(id)?.input;
    if (!input) return;
    input.x = a.x;
    input.y = a.y;
    input.behind = a.behind;
    input.seen = hasLabel(a, stage.width, Math.min(stage.height, sightBottom()));
    if (!input.seen && !a.behind) moveOut(input);
    inputs.push(input);
  };

  const write = (chip: Chip, label: MarkerLabel, ids: readonly string[]) => {
    const more = ids.length - 1;
    chip.pin.style.setProperty('--status', label.color);
    chip.text.textContent = more ? `+${ids.length}` : label.name;
    chip.button.toggleAttribute('data-merged', more > 0);
    chip.button.setAttribute('aria-label', `${label.spoken}, off screen${more ? `, and ${more} more` : ''}`);
    chip.button.title = more ? ids.map(id => labels.get(id)?.name ?? id).join(', ') : '';
    chip.label = label;
    chip.ids.length = 0;
    for (let i = 0; i < ids.length; i++) chip.ids.push(ids[i]);
  };

  const show = (p: EdgePointer) => {
    const chip = chips.get(p.ids[0]);
    const label = labels.get(p.ids[0]);
    if (!chip || !label) return;
    chip.round = round;
    if (label !== chip.label || !sameIds(chip.ids, p.ids)) write(chip, label, p.ids);
    const x = onPixel(p.x - box.left);
    const y = onPixel(p.y - box.top);
    if (x !== chip.x || y !== chip.y) {
      chip.pin.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      chip.x = x;
      chip.y = y;
    }
    if (!(Math.abs(p.angle - chip.angle) <= TURN_RAD)) {
      chip.arrow.style.transform = `rotate(${p.angle}rad)`;
      // Where the chip sits against its point: the point is on the side of the chip that faces the rim.
      chip.pin.style.setProperty('--ex', Math.cos(p.angle).toFixed(3));
      chip.pin.style.setProperty('--ey', Math.sin(p.angle).toFixed(3));
      chip.angle = p.angle;
    }
    if (!chip.shown) {
      chip.pin.style.visibility = 'visible';
      chip.shown = true;
    }
  };

  /**
   * A chip that hides would drop the focus on the page, so it passes it on: to its building's label or, if that is off the
   * map too, to the chip that now stands for the building.
   */
  const passFocus = (id: string) => {
    const label = view.parentElement?.querySelector<HTMLElement>(`.spot-marker[data-building="${CSS.escape(id)}"]`);
    label?.focus({ preventScroll: true });
    if (label && document.activeElement === label) return;
    const next = pointers.find(p => p.ids.includes(id));
    if (next) chips.get(next.ids[0])?.button.focus({ preventScroll: true });
  };

  const hideUnlessLeading = (chip: Chip, id: string) => {
    if (!chip.shown || chip.round === round) return;
    if (document.activeElement === chip.button) passFocus(id);
    chip.pin.style.visibility = 'hidden';
    chip.shown = false;
    onHide(id);
  };

  const isCovered = (p: EdgePointer): boolean => {
    for (let i = 0; i < covers.boxes.length; i++) if (isNear(p, covers.boxes[i], 0)) return true;
    return false;
  };

  const cover = () => {
    rim.length = 0;
    for (let i = 0; i < pointers.length; i++) {
      rim.push(pointers[i]);
      const chip = chips.get(pointers[i].ids[0]);
      const covered = isCovered(pointers[i]);
      if (!chip || chip.covered === covered) continue;
      chip.pin.toggleAttribute('data-covered', covered);
      chip.covered = covered;
    }
    for (let i = 0; i < covers.boxes.length; i++) rim.push(covers.boxes[i]);
    anchors.setRim(rim, sightBottom());
  };

  const update = () => {
    inputs.length = 0;
    anchors.forEach(collect);
    opts.maxChips = maxEdgeChips(stage.width);
    pointers = box.right > box.left && box.bottom > box.top ? edgePointersInto(inputs, box, opts, scratch) : NONE;
    round++;
    for (let i = 0; i < pointers.length; i++) show(pointers[i]);
    chips.forEach(hideUnlessLeading);
    cover();
  };

  const writeOwnName = (chip: Chip, id: string) => {
    const label = labels.get(id);
    if (label) write(chip, label, [id]);
  };
  const readWidth = (chip: Chip) => {
    const w = chip.button.offsetWidth;
    if (w > 0) chip.input.width = w; // a hidden layer measures 0
  };
  /** The layout goes by how wide each chip is with its own name on it. All are written before any is read: one reflow. */
  const remeasure = () => {
    chips.forEach(writeOwnName);
    chips.forEach(readWidth);
    update();
  };

  return {
    set(nextLabels, nextPhone, touch) {
      labels = nextLabels;
      phone = nextPhone;
      opts.tap = touch ? TAP_PX : 0;
      readView();
      remeasure();
    },
    remeasure,
    resize() {
      if (readView()) remeasure();
      else update();
    },
    update,
    cover,
  };
}

interface Props {
  /** The phone layout: the view ends where the sheet begins, and that is where the seen test ends too. */
  phone: boolean;
  anchors: AnchorStore;
  /** Every study building's label (name, percent, status colour). */
  labels: ReadonlyMap<string, MarkerLabel>;
  /** The mouse is over a chip (true) or left it: the building behind a chip must not be hovered meanwhile. */
  onOver(over: boolean): void;
  /** A chip was tapped or clicked (`touch`: by a finger): glide to the building and open it. */
  onGo(id: string, touch: boolean): void;
}

/** Edge pointers: a chip for each study building that is out of view, pointing the way to it. */
export default function EdgePointers({ phone, anchors, labels, onGo, onOver }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const chips = useRef(new Map<string, Chip>());
  const layer = useRef<ChipLayer | null>(null);
  const touch = useCoarsePointer() || phone;

  const over = useRef<string | null>(null);
  const enter = useCallback(
    (id: string) => {
      over.current = id;
      onOver(true);
    },
    [onOver],
  );
  // Also when a chip hides or goes: the browser would not say so until the pointer next moves.
  const leave = useCallback(
    (id: string) => {
      if (over.current !== id) return;
      over.current = null;
      onOver(false);
    },
    [onOver],
  );

  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const mine = createChipLayer(el, chips.current, anchors, leave);
    layer.current = mine;
    const unsubscribe = anchors.subscribe(mine.update);
    const uncover = coversOf(anchors).onChange(mine.cover);
    const sizes = new ResizeObserver(mine.resize);
    sizes.observe(el);
    document.fonts.addEventListener('loadingdone', mine.remeasure);
    return () => {
      unsubscribe();
      uncover();
      sizes.disconnect();
      document.fonts.removeEventListener('loadingdone', mine.remeasure);
      anchors.setRim([], Infinity);
      layer.current = null;
    };
  }, [anchors, leave]);

  // After the effect above, whose layer it fills in.
  useEffect(() => {
    layer.current?.set(labels, phone, touch);
  }, [labels, phone, touch, anchors, leave]);

  // Not on phones, where they move with the sheet, in a strip of the map that is theirs.
  useEffect(() => {
    const stage = view.current?.offsetParent;
    if (!phone && stage instanceof HTMLElement) return coverControls(stage, coversOf(anchors));
  }, [phone, anchors]);

  return (
    <div ref={view} className="edge-pointers" style={phone ? PHONE_VIEW : undefined}>
      {Array.from(labels.keys(), id => (
        <EdgeChip key={id} id={id} chips={chips} onGo={onGo} onEnter={enter} onLeave={leave} />
      ))}
    </div>
  );
}

interface ChipProps {
  id: string;
  chips: RefObject<Map<string, Chip>>;
  onGo(id: string, touch: boolean): void;
  onEnter(id: string): void;
  onLeave(id: string): void;
}

function EdgeChip({ id, chips, onGo, onEnter, onLeave }: ChipProps) {
  const pin = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const arrow = useRef<SVGSVGElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!pin.current || !button.current || !arrow.current || !text.current) return;
    const mine = createChip(id, { pin: pin.current, button: button.current, arrow: arrow.current, text: text.current });
    const registry = chips.current;
    registry.set(id, mine);
    return () => {
      if (registry.get(id) === mine) registry.delete(id);
      onLeave(id);
    };
  }, [chips, id, onLeave]);
  // The map controls capture the pointer on the stage at pointerdown, so the chip never gets the pointerup and cannot
  // rely on its click: useTap detects the tap (and stops the click that follows from reaching the scene).
  const onPointerDown = useTap(button, pointerType => onGo(id, pointerType === 'touch'));
  return (
    <div ref={pin} className="edge-pin">
      <button
        ref={button}
        type="button"
        className="edge-chip"
        onPointerEnter={e => {
          if (e.pointerType !== 'touch') onEnter(id);
        }}
        onPointerLeave={e => {
          if (e.pointerType !== 'touch') onLeave(id);
        }}
        onPointerDown={onPointerDown}
        onClick={e => {
          // Keyboard activation only (detail 0). A pointer tap was handled by useTap, whose capture-phase guard also
          // swallowed the click after it: a stopPropagation here could not, as R3F's native listener on the stage
          // has already read the click by the time React's onClick runs.
          if (e.detail === 0) onGo(id, false);
        }}
      >
        <svg ref={arrow} className="edge-chip__arrow" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
          <path d="M1.4 1.2 9.2 5 1.4 8.8 3.2 5Z" fill="currentColor" />
        </svg>
        <span className="edge-chip__dot" />
        <span ref={text} className="edge-chip__name" />
      </button>
    </div>
  );
}
