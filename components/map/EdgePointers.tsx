'use client';

import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import type { Anchor, AnchorStore } from '@/lib/map/anchors';
import { COMPACT_WIDTH, type EdgeInput, type EdgeOptions, chipName, createEdgeScratch, edgePointersInto, isAnchorSeen, maxEdgeChips } from '@/lib/map/edges';
import type { MarkerLabel } from '@/lib/map/markers';
import { CONTROLS_STRIP_PX, PEEK_PX } from '@/lib/mobile/layout';
import { useTap } from './useTap';

// Pointers to study buildings that are out of view: small chips round the rim of the map. Plain DOM inside the map stage
// (like the pills), so a pan or pinch that starts on one still moves the map; the scene's anchor loop drives them through
// the anchor store, and they write to the DOM only when something changed (no React render per frame).

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  /** The map stage the view sits in. */
  stageWidth: number;
  stageHeight: number;
}

/** What was last written to a chip (Infinity/null: nothing yet). */
interface ChipWrite {
  shown: boolean;
  x: number;
  y: number;
  angle: number;
  count: number;
  label: MarkerLabel | null;
}

interface ChipEls {
  pin: HTMLElement;
  arrow: SVGSVGElement;
  dot: HTMLElement;
  text: HTMLElement;
  button: HTMLElement;
}

const EMPTY: never[] = [];

/** On phones the view ends a strip above the sheet, so chips float clear of Reset view and the attribution. */
const PHONE_VIEW: CSSProperties = { bottom: `calc(var(--sheet-visible, ${PEEK_PX}px) + ${CONTROLS_STRIP_PX}px)` };

const unwritten = (): ChipWrite => ({ shown: false, x: Infinity, y: Infinity, angle: Infinity, count: 0, label: null });

/** The label a chip speaks: the building, its seat chance, that it is off screen, and how many more it stands for. */
function chipAria(label: MarkerLabel, count: number): string {
  const head = label.percent === '—' ? `${label.name}, no seat estimate` : `${label.name}, ${label.percent}`;
  return `${head}, off screen${count > 1 ? `, and ${count - 1} more` : ''}`;
}

interface Props {
  /** The phone layout: the view ends where the sheet begins, and that is where the seen test ends too. */
  phone: boolean;
  anchors: AnchorStore;
  /** Every study building's pill label (name, percent, status colour). */
  labels: ReadonlyMap<string, MarkerLabel>;
  /** The mouse is over a chip (true) or left it: the building behind a chip must not be hovered meanwhile. */
  onOver(over: boolean): void;
  /** A chip was tapped or clicked (`touch`: by a finger or keyboard-less tap): glide to the building and open it. */
  onGo(id: string, touch: boolean): void;
}

/** Edge pointers: one chip per study building, shown only when it leads a pointer (see lib/map/edges). */
export default function EdgePointers({ phone, anchors, labels, onGo, onOver }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const chips = useRef(new Map<string, ChipEls>());
  const written = useRef(new Map<string, ChipWrite>());
  const latestLabels = useRef(labels);
  const refresh = useRef<() => void>(() => {});
  const latestPhone = useRef(phone);

  useEffect(() => {
    latestPhone.current = phone;
    refresh.current(); // crossing the breakpoint changes what counts as seen
  }, [phone]);

  useEffect(() => {
    latestLabels.current = labels;
    refresh.current(); // new data: names, percents and colours may have changed
  }, [labels]);

  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const box: Box = { left: 0, top: 0, width: 0, height: 0, stageWidth: 0, stageHeight: 0 };
    const measure = () => {
      box.left = el.offsetLeft;
      box.top = el.offsetTop;
      box.width = el.clientWidth;
      box.height = el.clientHeight;
      box.stageWidth = el.offsetParent?.clientWidth ?? 0;
      box.stageHeight = el.offsetParent?.clientHeight ?? 0;
    };
    // Reused between runs.
    const inputs: EdgeInput[] = [];
    const pool = new Map<string, EdgeInput>();
    const led = new Set<string>();
    const rect = { top: 0, right: 0, bottom: 0, left: 0 };
    const scratch = createEdgeScratch();
    const opts: EdgeOptions = {};
    let compact = false;

    const collect = (id: string, a: Readonly<Anchor>) => {
      // On phones the sheet covers the bottom of the stage, and the layer ends a strip above its top: the map down to the
      // sheet is seen, the strip included (a building there needs no chip; chips just never sit in the strip).
      const seenHeight = latestPhone.current ? box.top + box.height + CONTROLS_STRIP_PX : box.stageHeight;
      if (isAnchorSeen(a.x, a.y, a.behind, box.stageWidth, seenHeight)) return;
      let input = pool.get(id);
      if (!input) pool.set(id, (input = { id, x: 0, y: 0, behind: false }));
      input.x = a.x - box.left;
      input.y = a.y - box.top;
      input.behind = a.behind;
      inputs.push(input);
    };

    const hide = (id: string, w: ChipWrite) => {
      if (!w.shown) return;
      const c = chips.current.get(id);
      if (c) c.pin.style.visibility = 'hidden';
      w.shown = false;
    };

    const hideIfNotLed = (w: ChipWrite, id: string) => {
      if (!led.has(id)) hide(id, w);
    };

    const update = () => {
      inputs.length = 0;
      anchors.forEach(collect);
      rect.right = box.width;
      rect.bottom = box.height;
      opts.maxChips = maxEdgeChips(box.stageWidth);
      const pointers = box.width > 0 && box.height > 0 ? edgePointersInto(inputs, rect, opts, scratch) : EMPTY;
      const small = box.stageWidth < COMPACT_WIDTH;
      if (small !== compact) {
        compact = small;
        el.classList.toggle('is-compact', small);
      }
      led.clear();
      for (let i = 0; i < pointers.length; i++) {
        const p = pointers[i];
        const id = p.ids[0];
        const c = chips.current.get(id);
        const label = latestLabels.current.get(id);
        if (!c || !label) continue;
        led.add(id);
        let w = written.current.get(id);
        if (!w) written.current.set(id, (w = unwritten()));
        if (Math.abs(p.x - w.x) > 0.1 || Math.abs(p.y - w.y) > 0.1) {
          c.pin.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
          w.x = p.x;
          w.y = p.y;
        }
        if (Math.abs(p.angle - w.angle) > 0.005) {
          c.arrow.style.transform = `rotate(${p.angle}rad)`;
          // Where the chip sits against its point: the point is on the side of the chip that faces the rim.
          c.pin.style.setProperty('--ex', Math.cos(p.angle).toFixed(3));
          c.pin.style.setProperty('--ey', Math.sin(p.angle).toFixed(3));
          w.angle = p.angle;
        }
        const count = p.ids.length;
        if (label !== w.label || count !== w.count) {
          c.dot.style.background = label.color;
          c.text.textContent = count > 1 ? `+${count}` : chipName(label.name);
          c.text.dataset.single = count > 1 ? '0' : '1'; // a compact chip leaves out a single building's name (data-single="1", CSS), never a merged chip's "+N"
          c.button.setAttribute('aria-label', chipAria(label, count));
          c.button.title = count > 1 ? p.ids.map(i => latestLabels.current.get(i)?.name ?? i).join(', ') : label.name;
          w.label = label;
          w.count = count;
        }
        if (!w.shown) {
          c.pin.style.visibility = 'visible';
          w.shown = true;
        }
      }
      written.current.forEach(hideIfNotLed);
    };

    refresh.current = () => {
      measure();
      update();
    };
    measure();
    update();
    const unsubscribe = anchors.subscribe(update);
    const observer = new ResizeObserver(() => refresh.current());
    observer.observe(el);
    return () => {
      unsubscribe();
      observer.disconnect();
      refresh.current = () => {};
    };
  }, [anchors]);

  return (
    <div ref={view} className="edge-pointers" style={phone ? PHONE_VIEW : undefined}>
      {Array.from(labels.keys(), id => (
        <EdgeChip key={id} id={id} chips={chips} onGo={onGo} onOver={onOver} />
      ))}
    </div>
  );
}

interface ChipProps {
  id: string;
  chips: RefObject<Map<string, ChipEls>>;
  onGo(id: string, touch: boolean): void;
  onOver(over: boolean): void;
}

function EdgeChip({ id, chips, onGo, onOver }: ChipProps) {
  const pin = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const arrow = useRef<SVGSVGElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!pin.current || !button.current || !arrow.current || !dot.current || !text.current) return;
    const mine: ChipEls = { pin: pin.current, button: button.current, arrow: arrow.current, dot: dot.current, text: text.current };
    const registry = chips.current;
    registry.set(id, mine);
    return () => {
      if (registry.get(id) === mine) registry.delete(id);
    };
  }, [chips, id]);
  // The map controls capture the pointer on the stage at pointerdown, so the chip never gets the pointerup and cannot
  // rely on its click: useTap detects the tap (and stops the click that follows from reaching the scene).
  const onPointerDown = useTap(pointerType => onGo(id, pointerType === 'touch'));
  return (
    <div ref={pin} className="edge-pin">
      <button
        ref={button}
        type="button"
        className="edge-chip"
        onPointerEnter={e => {
          if (e.pointerType !== 'touch') onOver(true);
        }}
        onPointerLeave={e => {
          if (e.pointerType !== 'touch') onOver(false);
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
          <path d="M1.5 5h6.5M5 1.8 8.2 5 5 8.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span ref={dot} className="edge-chip__dot" />
        <span ref={text} className="edge-chip__name" />
      </button>
    </div>
  );
}
