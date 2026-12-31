// Screen anchors: where each study building's top-centre is on screen, published once per frame by the 3D scene and
// read by the pills, the popup and the edge pointers, which write to the DOM themselves (no React render per frame).

import { stackHeight } from './geometry';

/** A building's anchor, in CSS pixels relative to the map stage (x right, y down). */
export interface Anchor {
  x: number;
  y: number;
  /** Behind the camera: x and y are then mirrored through the stage centre (the projection flips them). */
  behind: boolean;
}

/** A box on the stage, in stage px. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Metres between the top of a building's floor stack and its anchor (the foot of its label's stem). */
export const ANCHOR_RISE = 4;

/** A label rides on a stem this tall (px) above its anchor, and shrinks to a dot this wide, ring included. As drawn in labels.css. */
export const LABEL_STEM_PX = 9;
export const LABEL_DOT_PX = 12;

/** Height (m) of a building's anchor: the top of its stack of `floors` (opened by `explode`, 0..1) plus ANCHOR_RISE. */
export function anchorHeight(height: number, floors: number, explode: number): number {
  return stackHeight(height, floors, explode) + ANCHOR_RISE;
}

/** What the edge pointers leave over for the labels. */
export interface Rim {
  /** The boxes their chips fill, for the labels to keep clear of. */
  chips: ReadonlyArray<Readonly<Box>>;
  /** Where the map in sight ends, in px down the stage: on phones the sheet covers the rest. */
  bottom: number;
}

export interface AnchorStore {
  /** Records building `id`'s anchor (copied). True if it changed: first sight, a move, or a flag. */
  setAnchor(id: string, a: Readonly<Anchor>): boolean;
  /** The anchor as last recorded; read-only. */
  getAnchor(id: string): Readonly<Anchor> | undefined;
  /** Calls `fn` for every recorded anchor, in the order first seen. Allocates nothing; `a` is live and read-only (copy it to keep it). */
  forEach(fn: (id: string, a: Readonly<Anchor>) => void): void;
  /** Runs `fn` after each frame in which an anchor changed (see flush). Returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** Ends a frame: tells subscribers, once, if any anchor changed since the last flush. */
  flush(): void;
  /** Records where building `id` is on the stage, all of it, its floors come apart (`box` is copied). Null: it cannot be said. */
  setFrame(id: string, box: Readonly<Box> | null): void;
  /** That box, if it was last recorded for building `id`; live and read-only. */
  frameOf(id: string): Readonly<Box> | null;
  /** EdgePointers sets the rim whenever it lays its chips out (`chips` is kept, not copied); live and read-only to the rest. */
  setRim(chips: Rim['chips'], bottom: number): void;
  rim(): Readonly<Rim>;
  /**
   * Runs `fn` when the rim is set between frames (the phone's sheet moved, or a name changed): no frame need follow, so
   * the labels have to be told. Returns the undo.
   */
  onRim(fn: () => void): () => void;
}

/**
 * Moves smaller than this (px) are float noise: the map controls rebuild the camera from its angles every frame, so even a
 * still camera's anchors wobble in their last digits. Any real move is recorded, so a building at rest has its exact anchor.
 */
const NOISE_PX = 1e-3;

const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= NOISE_PX;
const isSameBox = (a: Readonly<Box>, b: Readonly<Box>): boolean => isSame(a.left, b.left) && isSame(a.top, b.top) && isSame(a.right, b.right) && isSame(a.bottom, b.bottom);

/** A per-frame store of anchors by building id. Setting and flushing allocate nothing once every building is known. */
export function createAnchorStore(): AnchorStore {
  const anchors = new Map<string, Anchor>();
  // Replaced, never mutated, so a flush can run the list it started with while a subscriber unsubscribes.
  let listeners: ReadonlyArray<() => void> = [];
  const rim: Rim = { chips: [], bottom: Infinity };
  const frame: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let framed: string | null = null;
  let rimListener: (() => void) | null = null;
  let dirty = false;
  let flushing = false;
  // forEach hands Map.forEach one shared function (no closure per call).
  let visitor: (id: string, a: Readonly<Anchor>) => void = () => {};
  const visit = (a: Anchor, id: string) => visitor(id, a);
  return {
    setAnchor(id, a) {
      const cur = anchors.get(id);
      if (!cur) {
        anchors.set(id, { x: a.x, y: a.y, behind: a.behind });
      } else {
        if (isSame(cur.x, a.x) && isSame(cur.y, a.y) && cur.behind === a.behind) return false;
        cur.x = a.x;
        cur.y = a.y;
        cur.behind = a.behind;
      }
      dirty = true;
      return true;
    },
    getAnchor: id => anchors.get(id),
    setFrame(id, box) {
      const of = box ? id : null;
      if (of === framed && (!box || isSameBox(frame, box))) return;
      framed = of;
      if (box) Object.assign(frame, box);
      dirty = true;
    },
    frameOf: id => (id === framed ? frame : null),
    forEach(fn) {
      visitor = fn;
      anchors.forEach(visit);
    },
    subscribe(fn) {
      listeners = [...listeners, fn];
      return () => {
        listeners = listeners.filter(l => l !== fn);
      };
    },
    flush() {
      if (!dirty) return;
      dirty = false;
      const current = listeners;
      flushing = true;
      try {
        for (let i = 0; i < current.length; i++) current[i]();
      } finally {
        flushing = false;
      }
    },
    setRim(chips, bottom) {
      rim.chips = chips;
      rim.bottom = bottom;
      if (!flushing) rimListener?.();
    },
    rim: () => rim,
    onRim(fn) {
      rimListener = fn;
      return () => {
        if (rimListener === fn) rimListener = null;
      };
    },
  };
}

/**
 * Whether a building shows on a `width` x `height` stage: its anchor is on it, or so little below it that its label
 * still is. Otherwise its label hides and an edge pointer stands in for it. (Off a side or the top there is no such
 * margin: a label there has shrunk to its dot, right above the anchor.)
 */
export function isAnchorSeen(a: Pick<Anchor, 'x' | 'y' | 'behind'>, width: number, height: number): boolean {
  return !a.behind && a.x >= 0 && a.x <= width && a.y >= 0 && a.y <= height + LABEL_STEM_PX + LABEL_DOT_PX / 2;
}

/** The nearest whole device pixel (in CSS px): text is only sharp on one. */
export function onPixel(v: number): number {
  const density = globalThis.devicePixelRatio || 1;
  return Math.round(v * density) / density;
}

/** Fills `out` with a `w` x `h` box standing on a label's stem above an anchor: its plate, or its dot. */
export function boxAbove(a: Readonly<Pick<Anchor, 'x' | 'y'>>, w: number, h: number, out: Box): Box {
  out.left = a.x - w / 2;
  out.right = a.x + w / 2;
  out.bottom = a.y - LABEL_STEM_PX;
  out.top = out.bottom - h;
  return out;
}

/** Whether two boxes are less than `gap` px apart. */
export function isNear(a: Readonly<Box>, b: Readonly<Box>, gap: number): boolean {
  return a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
}

/** Offsets from the stage centre are capped at this (px), keeping the direction, so a point near the camera plane stays finite. */
const FAR_PX = 100_000;

/**
 * Fills `out` with the anchor of a point projected to normalized device coordinates (x right, y up, -1..1 across the
 * stage) on a `width` x `height` stage, and returns it.
 */
export function anchorFromNdc(ndcX: number, ndcY: number, behind: boolean, width: number, height: number, out: Anchor): Anchor {
  let dx = (ndcX * width) / 2;
  let dy = (-ndcY * height) / 2;
  if (Number.isNaN(dx) || Number.isNaN(dy)) {
    dx = 0;
    dy = 0;
  } else if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    // On the camera plane: only the direction is known.
    dx = Number.isFinite(dx) ? 0 : Math.sign(dx) * FAR_PX;
    dy = Number.isFinite(dy) ? 0 : Math.sign(dy) * FAR_PX;
  }
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  if (far > FAR_PX) {
    dx *= FAR_PX / far;
    dy *= FAR_PX / far;
  }
  out.x = width / 2 + dx;
  out.y = height / 2 + dy;
  out.behind = behind;
  return out;
}
