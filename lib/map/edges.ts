// Edge pointers: where, round the rim of the view, to point at study buildings that are out of sight. Pure geometry.
// edgePointersInto reuses a scratch (arrays and objects), so the per-frame path allocates nothing once warmed up.

import { type Box, boxAbove, isNear, LABEL_DOT_PX } from './anchors';

/** A building's anchor in stage px; it may lie far outside the view. `behind`: the anchor is mirrored through the stage centre. */
export interface EdgeInput {
  id: string;
  x: number;
  y: number;
  behind: boolean;
  /** In sight although outside the view (near its edge, say), so it has its label and needs no pointer. */
  seen?: boolean;
  /** How wide its chip is with only its own name on it (px). Default CHIP_WIDTH_PX. */
  width?: number;
}

/** One pointer: the buildings it stands for (nearest the view centre first), its point on the rim, and the box its chip fills. */
export interface EdgePointer extends Box {
  ids: string[];
  x: number;
  y: number;
  /** Radians; 0 points right and positive turns clockwise on screen (y is down). */
  angle: number;
}

export interface EdgeOptions {
  /** Pointers sit this far (px) inside the view's edges. Default 22. */
  inset?: number;
  /** The least room a chip takes either way (px): a finger's 44 on a touch screen, so no two tap areas overlap. Default 0. */
  tap?: number;
  /** At most this many pointers: the closest ones merge until it holds. Default: no limit. */
  maxChips?: number;
}

/** A chip's height, as in labels.css, and the gap chips keep between them; ones closer than that merge. */
export const CHIP_HEIGHT_PX = 24;
const CHIP_GAP_PX = 6;
/**
 * Slack (px) that keeps the chips steady as the map moves. Buildings that shared a pointer part only when their chips
 * would be this much further apart. A chip that slid off a dot changes sides only when that is this much shorter, and
 * returns only when the dot is this much clearer.
 */
const STAY_PX = 10;
/** Chips keep this far (px) from a label's dot, and from the view's edges when they slide off one. */
const DOT_GAP_PX = 4;
const EDGE_GAP_PX = 8;
/** The width of a chip whose own is not known. */
const CHIP_WIDTH_PX = 104;
/** The width of a chip that says "+N", with one digit or two. */
const mergedWidth = (count: number): number => (count < 10 ? 56 : 62);

/** A building out of view and, until it merges into another's, the pointer it leads. */
interface Node {
  id: string;
  /** Distance of the building's own anchor from the view centre. */
  dist: number;
  /** Its place in rim order, clockwise from the top-left corner. */
  t: number;
  /** Index of the node leading its pointer: its own, or an earlier one. */
  lead: number;
  /** Which pointer it was in last time, or -1. */
  last: number;
  // The pointer: how many buildings, the sum of their directions, its own direction, and its point and chip width.
  count: number;
  sumX: number;
  sumY: number;
  dirX: number;
  dirY: number;
  x: number;
  y: number;
  width: number;
}

/** Reusable working memory for edgePointersInto. */
export interface EdgeScratch {
  nodes: Node[];
  dists: number[];
  /** The result, and every pointer ever handed out in one, to hand out again. */
  out: EdgePointer[];
  pool: EdgePointer[];
  /** The dots of the labels in sight; the first `dotCount` are in use. */
  dots: Box[];
  dotCount: number;
  /** Which pointer (its index in `out`) each building was in last time; -1 for one in sight. */
  last: Map<string, number>;
  /** How far the chip led by each building was slid last time (px along its side, signed). */
  slid: Map<string, number>;
  /** A chip's box where it is, and where it is being tried. */
  home: Box;
  spot: Box;
  /** The view's centre, and half the size of the rim's rectangle. */
  cx: number;
  cy: number;
  hw: number;
  hh: number;
}

const emptyBox = (): Box => ({ left: 0, top: 0, right: 0, bottom: 0 });

export function createEdgeScratch(): EdgeScratch {
  return {
    nodes: [],
    dists: [],
    out: [],
    pool: [],
    dots: [],
    dotCount: 0,
    last: new Map(),
    slid: new Map(),
    home: emptyBox(),
    spot: emptyBox(),
    cx: 0,
    cy: 0,
    hw: 1,
    hh: 1,
  };
}

const nodeAt = (s: EdgeScratch, i: number): Node => {
  while (s.nodes.length <= i) s.nodes.push({ id: '', dist: 0, t: 0, lead: 0, last: -1, count: 0, sumX: 0, sumY: 0, dirX: 0, dirY: 0, x: 0, y: 0, width: 0 });
  return s.nodes[i];
};
const outAt = (s: EdgeScratch, i: number): EdgePointer => {
  while (s.pool.length <= i) s.pool.push({ ids: [], x: 0, y: 0, angle: 0, ...emptyBox() });
  return (s.out[i] = s.pool[i]);
};
const dotAt = (s: EdgeScratch, i: number): Box => {
  while (s.dots.length <= i) s.dots.push(emptyBox());
  return s.dots[i];
};

const TURN = 2 * Math.PI;

const before = (a: Node, b: Node): boolean => (a.t !== b.t ? a.t < b.t : a.dist !== b.dist ? a.dist < b.dist : a.id < b.id);

/** Which side of the rim a pointer is on: the ray to it leaves through the top or bottom unless it is flatter than the diagonal. */
const onTopOrBottom = (n: Node, s: EdgeScratch): boolean => Math.abs(n.dirY) * s.hw >= Math.abs(n.dirX) * s.hh;

/**
 * Aims a pointer along the mean direction of its buildings and puts it where that meets the rim. (The mean of their
 * points would cut inside the view across a corner.)
 */
function aim(n: Node, s: EdgeScratch): void {
  const len = Math.hypot(n.sumX, n.sumY);
  // No direction (straight behind the centre, or opposite ones cancelling out): point up.
  n.dirX = len > 1e-9 ? n.sumX / len : 0;
  n.dirY = len > 1e-9 ? n.sumY / len : -1;
  const reach = onTopOrBottom(n, s) ? s.hh / Math.abs(n.dirY) : s.hw / Math.abs(n.dirX);
  n.x = s.cx + n.dirX * reach;
  n.y = s.cy + n.dirY * reach;
}

// A chip sits inside the rim with the side it points to on its point (as labels.css draws it), so this is its centre.
const chipX = (n: Node): number => n.x - (n.dirX * n.width) / 2;
const chipY = (n: Node): number => n.y - (n.dirY * CHIP_HEIGHT_PX) / 2;

function chipBox(n: Node, out: Box): Box {
  out.left = chipX(n) - n.width / 2;
  out.right = out.left + n.width;
  out.top = chipY(n) - CHIP_HEIGHT_PX / 2;
  out.bottom = out.top + CHIP_HEIGHT_PX;
  return out;
}

/** Whether two chips are too close: they would overlap, or on a touch screen their tap areas would. */
function meet(a: Node, b: Node, tap: number): boolean {
  const stay = a.last >= 0 && a.last === b.last ? STAY_PX : 0;
  const width = (Math.max(a.width + CHIP_GAP_PX, tap) + Math.max(b.width + CHIP_GAP_PX, tap)) / 2 + stay;
  const height = Math.max(CHIP_HEIGHT_PX + CHIP_GAP_PX, tap) + stay;
  return Math.abs(chipX(a) - chipX(b)) < width && Math.abs(chipY(a) - chipY(b)) < height;
}

/** Whether the chip of node `i` has a clear spot where it is: inside the view, off every dot, and apart from the other chips. */
function isClear(s: EdgeScratch, n: number, i: number, view: Box, tap: number): boolean {
  const node = s.nodes[i];
  const spot = chipBox(node, s.spot);
  if (spot.left < view.left + EDGE_GAP_PX || spot.right > view.right - EDGE_GAP_PX) return false;
  if (spot.top < view.top + EDGE_GAP_PX || spot.bottom > view.bottom - EDGE_GAP_PX) return false;
  for (let d = 0; d < s.dotCount; d++) if (isNear(spot, s.dots[d], DOT_GAP_PX)) return false;
  for (let j = 0; j < n; j++) if (j !== i && s.nodes[j].lead === j && meet(node, s.nodes[j], tap)) return false;
  return true;
}

/**
 * Slides node `i`'s chip along its side of the rim, as little as it takes, off any dot it would cover: a dot marks a
 * place, a pointer only the way to one. It still points the same way. With no clear spot beside the dot it stays put.
 */
function makeWay(s: EdgeScratch, n: number, i: number, view: Box, tap: number): void {
  const node = s.nodes[i];
  const { x, y } = node;
  const sideways = onTopOrBottom(node, s);
  const home = chipBox(node, s.home);
  const was = s.slid.get(node.id) ?? 0;
  const reach = DOT_GAP_PX + (was === 0 ? 0 : STAY_PX);
  let move = 0;
  let cost = Infinity;
  for (let d = 0; d < s.dotCount; d++) {
    const dot = s.dots[d];
    if (!isNear(home, dot, reach)) continue;
    // Just past this dot, on either side of it.
    const back = Math.min(0, sideways ? dot.left - DOT_GAP_PX - home.right : dot.top - DOT_GAP_PX - home.bottom);
    const on = Math.max(0, sideways ? dot.right + DOT_GAP_PX - home.left : dot.bottom + DOT_GAP_PX - home.top);
    for (let side = 0; side < 2; side++) {
      const by = side === 0 ? back : on;
      const price = Math.abs(by) - (by * was > 0 ? STAY_PX : 0);
      if (price >= cost) continue;
      node.x = sideways ? x + by : x;
      node.y = sideways ? y : y + by;
      if (!isClear(s, n, i, view, tap)) continue;
      move = by;
      cost = price;
    }
  }
  s.slid.set(node.id, move);
  node.x = sideways ? x + move : x;
  node.y = sideways ? y : y + move;
}

/**
 * Pointers for the inputs that are out of sight (outside `view` and not marked seen, or behind the camera): each sits
 * where the ray from the view's centre toward the building (reversed for one behind the camera) meets the view shrunk by
 * `inset`. While any two chips meet, or there are more than `maxChips`, the closest such pair becomes one that stands
 * for all their buildings; it moves along the rim, so it is compared with the rest again. That holds right round the
 * rim: across corners, and from top to bottom in a very short view. Last, the chips make way for the dots of the labels
 * in sight. Ordered clockwise from the top-left corner.
 * Fills and returns `scratch.out` (valid until the next call with the same scratch, which also remembers this
 * layout, to keep the next one steady). Inputs that are not finite are ignored.
 */
export function edgePointersInto(inputs: readonly EdgeInput[], view: Box, opts: EdgeOptions, s: EdgeScratch): EdgePointer[] {
  const inset = opts.inset ?? 22;
  const tap = opts.tap ?? 0;
  const maxChips = Math.max(1, opts.maxChips ?? Infinity);
  s.cx = (view.left + view.right) / 2;
  s.cy = (view.top + view.bottom) / 2;
  s.hw = Math.max(1, (view.right - view.left) / 2 - inset);
  s.hh = Math.max(1, (view.bottom - view.top) / 2 - inset);
  const corner = Math.atan2(-s.hh, -s.hw);

  let n = 0;
  s.dotCount = 0;
  for (let i = 0; i < inputs.length; i++) {
    const { id, x, y, behind, seen, width } = inputs[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (!behind && (seen || (x >= view.left && x <= view.right && y >= view.top && y <= view.bottom))) {
      boxAbove(inputs[i], LABEL_DOT_PX, LABEL_DOT_PX, dotAt(s, s.dotCount++));
      s.last.set(id, -1);
      continue;
    }
    const dist = Math.hypot(x - s.cx, y - s.cy);
    const toward = dist > 0 ? (behind ? -1 : 1) / dist : 0;
    const node = nodeAt(s, n++);
    node.id = id;
    node.dist = dist;
    node.count = 1;
    node.sumX = (x - s.cx) * toward;
    node.sumY = (y - s.cy) * toward;
    node.width = width ?? CHIP_WIDTH_PX;
    node.last = s.last.get(id) ?? -1;
    aim(node, s);
    node.t = (Math.atan2(node.dirY, node.dirX) - corner + TURN) % TURN;
  }
  // Insertion sort along the rim (a handful of buildings).
  for (let i = 1; i < n; i++) {
    for (let j = i; j > 0 && before(s.nodes[j], s.nodes[j - 1]); j--) {
      const a = s.nodes[j];
      s.nodes[j] = s.nodes[j - 1];
      s.nodes[j - 1] = a;
    }
  }
  for (let i = 0; i < n; i++) s.nodes[i].lead = i;

  for (let left = n; ; left--) {
    let first = -1;
    let second = -1;
    let closest = Infinity;
    for (let i = 0; i < n; i++) {
      const a = s.nodes[i];
      if (a.lead !== i) continue;
      for (let j = i + 1; j < n; j++) {
        const b = s.nodes[j];
        if (b.lead !== j || (left <= maxChips && !meet(a, b, tap))) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < closest) {
          closest = d;
          first = i;
          second = j;
        }
      }
    }
    if (first < 0) break;
    const a = s.nodes[first];
    const b = s.nodes[second];
    a.count += b.count;
    a.sumX += b.sumX;
    a.sumY += b.sumY;
    a.width = mergedWidth(a.count);
    aim(a, s);
    for (let i = second; i < n; i++) if (s.nodes[i].lead === second) s.nodes[i].lead = first;
  }

  for (let i = 0; i < n; i++) if (s.nodes[i].lead === i) makeWay(s, n, i, view, tap);

  let count = 0;
  for (let i = 0; i < n; i++) {
    const lead = s.nodes[i];
    if (lead.lead !== i) continue;
    const p = outAt(s, count);
    let len = 0;
    for (let j = i; j < n; j++) {
      const node = s.nodes[j];
      if (node.lead !== i) continue;
      s.last.set(node.id, count);
      // Nearest the view centre first.
      let pos = len++;
      while (pos > 0 && (s.dists[pos - 1] > node.dist || (s.dists[pos - 1] === node.dist && p.ids[pos - 1] > node.id))) {
        p.ids[pos] = p.ids[pos - 1];
        s.dists[pos] = s.dists[pos - 1];
        pos--;
      }
      p.ids[pos] = node.id;
      s.dists[pos] = node.dist;
    }
    p.ids.length = len;
    p.x = lead.x;
    p.y = lead.y;
    p.angle = Math.atan2(lead.dirY, lead.dirX);
    chipBox(lead, p);
    count++;
  }
  s.out.length = count;
  return s.out;
}

/** edgePointersInto with a scratch of its own (allocates; for tests and one-off use). */
export function edgePointers(inputs: readonly EdgeInput[], view: Box, opts: EdgeOptions = {}): EdgePointer[] {
  return edgePointersInto(inputs, view, opts, createEdgeScratch());
}

/** The most pointers a stage `width` px wide has room for. */
export function maxEdgeChips(width: number): number {
  return width < 480 ? 4 : width < 800 ? 6 : 10;
}

/** Below this stage width (px) a pointer shows no name, only its arrow, dot and, if merged, "+N". */
export const COMPACT_WIDTH = 480;
