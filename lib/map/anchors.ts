// Screen anchors: where each study building's top-centre is on screen, published once per frame by the 3D scene and
// read by the pills, the popup and the edge pointers, which write to the DOM themselves (no React render per frame).

import { stackHeight } from './geometry';

/** A building's anchor, in CSS pixels relative to the map stage (x right, y down). */
export interface Anchor {
  x: number;
  y: number;
  /** Inside the stage and in front of the camera. */
  onScreen: boolean;
  /** Behind the camera: x and y are then mirrored through the stage centre (the projection flips them). */
  behind: boolean;
}

/** Metres between the top of a building's floor stack and its anchor (the tip of its pill's stem). */
export const ANCHOR_RISE = 4;

/** Height (m) of a building's anchor: the top of its stack of `floors` (opened by `explode`, 0..1) plus ANCHOR_RISE. */
export function anchorHeight(height: number, floors: number, explode: number): number {
  return stackHeight(height, floors, explode) + ANCHOR_RISE;
}

export interface AnchorStore {
  /** Records building `id`'s anchor (copied). True if it changed: first sight, a move of more than 0.1 px, or a flag. */
  setAnchor(id: string, a: Readonly<Anchor>): boolean;
  /** The anchor as last recorded; read-only. */
  getAnchor(id: string): Readonly<Anchor> | undefined;
  /** Calls `fn` for every recorded anchor, in the order first seen. Allocates nothing; `a` is live and read-only (copy it to keep it). */
  forEach(fn: (id: string, a: Readonly<Anchor>) => void): void;
  /** Runs `fn` after each frame in which an anchor changed (see flush). Returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** Ends a frame: tells subscribers, once, if any anchor changed since the last flush. */
  flush(): void;
}

/** Smaller moves (px) are not worth a DOM write. */
const MOVE_PX = 0.1;

/** A per-frame store of anchors by building id. Setting and flushing allocate nothing once every building is known. */
export function createAnchorStore(): AnchorStore {
  const anchors = new Map<string, Anchor>();
  // Replaced, never mutated, so a flush can run the list it started with while a subscriber unsubscribes.
  let listeners: ReadonlyArray<() => void> = [];
  let dirty = false;
  // forEach hands Map.forEach one shared function (no closure per call).
  let visitor: (id: string, a: Readonly<Anchor>) => void = () => {};
  const visit = (a: Anchor, id: string) => visitor(id, a);
  return {
    setAnchor(id, a) {
      const cur = anchors.get(id);
      if (!cur) {
        anchors.set(id, { x: a.x, y: a.y, onScreen: a.onScreen, behind: a.behind });
      } else {
        const same = Math.abs(cur.x - a.x) <= MOVE_PX && Math.abs(cur.y - a.y) <= MOVE_PX && cur.onScreen === a.onScreen && cur.behind === a.behind;
        if (same) return false;
        cur.x = a.x;
        cur.y = a.y;
        cur.onScreen = a.onScreen;
        cur.behind = a.behind;
      }
      dirty = true;
      return true;
    },
    getAnchor: id => anchors.get(id),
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
      for (let i = 0; i < current.length; i++) current[i]();
    },
  };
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
  out.onScreen = !behind && out.x >= 0 && out.x <= width && out.y >= 0 && out.y <= height;
  return out;
}
