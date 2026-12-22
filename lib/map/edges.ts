// Edge pointers: where, round the rim of the view, to point at study buildings that are out of sight. Pure geometry.
// edgePointersInto reuses a scratch (arrays and objects), so the per-frame path allocates nothing once warmed up.

/** A building's anchor in stage px; it may lie far outside the view. `behind`: the anchor is mirrored through the stage centre. */
export interface EdgeInput {
  id: string;
  x: number;
  y: number;
  behind: boolean;
}

/** One pointer: the buildings it stands for (nearest the view centre first), where to put it and which way it points. */
export interface EdgePointer {
  ids: string[];
  x: number;
  y: number;
  /** Radians; 0 points right and positive turns clockwise on screen (y is down). */
  angle: number;
}

export interface EdgeView {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface EdgeOptions {
  /** Pointers sit this far (px) inside the view's edges. Default 22. */
  inset?: number;
  /** A pointer joins the one before it along the rim when it is within mergeX horizontally and mergeY vertically of it (about a chip's size). Defaults 110 and 30. */
  mergeX?: number;
  mergeY?: number;
  /** At most this many pointers: the closest neighbours merge until it holds. Default: no limit. */
  maxChips?: number;
}

interface Raw {
  id: string;
  /** Distance of the building's own anchor from the view centre. */
  dist: number;
  x: number;
  y: number;
  angle: number;
  /** Position along the rim, clockwise from the top-left corner. */
  t: number;
}

/** A run of `count` pointers in rim order starting at `start` (it may wrap past the end back to 0). */
interface Group {
  start: number;
  count: number;
}

/** Reusable working memory for edgePointersInto. */
export interface EdgeScratch {
  raw: Raw[];
  groups: Group[];
  dists: number[];
  out: EdgePointer[];
}

export function createEdgeScratch(): EdgeScratch {
  return { raw: [], groups: [], dists: [], out: [] };
}

const rawAt = (s: EdgeScratch, i: number): Raw => {
  while (s.raw.length <= i) s.raw.push({ id: '', dist: 0, x: 0, y: 0, angle: 0, t: 0 });
  return s.raw[i];
};
const groupAt = (s: EdgeScratch, i: number): Group => {
  while (s.groups.length <= i) s.groups.push({ start: 0, count: 0 });
  return s.groups[i];
};
const outAt = (s: EdgeScratch, i: number): EdgePointer => {
  while (s.out.length <= i) s.out.push({ ids: [], x: 0, y: 0, angle: 0 });
  return s.out[i];
};

const before = (a: Raw, b: Raw): boolean => (a.t !== b.t ? a.t < b.t : a.dist !== b.dist ? a.dist < b.dist : a.id < b.id);

/**
 * Pointers for the inputs that are out of view (outside `view`, or behind the camera): each sits where the ray from the
 * view's centre toward the building (reversed for one behind the camera) meets the view shrunk by `inset`. Pointers
 * close together (within a chip's size, see EdgeOptions) become one, standing for all their buildings; beyond
 * `maxChips` the closest neighbours merge too. A merged pointer sits on that same rim, along its buildings' mean
 * direction. Ordered round the rim clockwise from the top-left corner.
 * Fills and returns `scratch.out` (valid until the next call with the same scratch). Inputs that are not finite are ignored.
 */
export function edgePointersInto(inputs: readonly EdgeInput[], view: EdgeView, opts: EdgeOptions, s: EdgeScratch): EdgePointer[] {
  const inset = opts.inset ?? 22;
  const mergeX = opts.mergeX ?? 110;
  const mergeY = opts.mergeY ?? 30;
  const maxChips = Math.max(1, opts.maxChips ?? Infinity);
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const hw = Math.max(1, (view.right - view.left) / 2 - inset);
  const hh = Math.max(1, (view.bottom - view.top) / 2 - inset);

  let n = 0;
  for (let i = 0; i < inputs.length; i++) {
    const { id, x, y, behind } = inputs[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (!behind && x >= view.left && x <= view.right && y >= view.top && y <= view.bottom) continue;
    let dx = x - cx;
    let dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (behind) {
      dx = -dx;
      dy = -dy;
    }
    if (dx === 0 && dy === 0) dy = -1; // straight behind the centre: no direction to go by, point up
    // Which side of the inset rectangle the ray leaves through: top/bottom unless it is flatter than the diagonal.
    const vertical = Math.abs(dy) * hw >= Math.abs(dx) * hh;
    const k = vertical ? hh / Math.abs(dy) : hw / Math.abs(dx);
    const px = cx + dx * k;
    const py = cy + dy * k;
    let t: number;
    if (vertical && dy < 0) t = px - cx + hw; // top, left to right
    else if (!vertical && dx > 0) t = 2 * hw + (py - cy + hh); // right, top to bottom
    else if (vertical) t = 2 * hw + 2 * hh + (cx + hw - px); // bottom, right to left
    else t = 4 * hw + 2 * hh + (cy + hh - py); // left, bottom to top
    const r = rawAt(s, n++);
    r.id = id;
    r.dist = dist;
    r.x = px;
    r.y = py;
    r.angle = Math.atan2(dy, dx);
    r.t = t;
  }
  // Insertion sort along the rim (a handful of buildings).
  for (let i = 1; i < n; i++) {
    for (let j = i; j > 0 && before(s.raw[j], s.raw[j - 1]); j--) {
      const a = s.raw[j];
      s.raw[j] = s.raw[j - 1];
      s.raw[j - 1] = a;
    }
  }

  // Greedy, along the rim: a pointer joins the group it follows while it is within a chip's size of that group's first pointer.
  let g = 0;
  for (let i = 0; i < n; i++) {
    const r = s.raw[i];
    if (g > 0) {
      const a = s.raw[s.groups[g - 1].start];
      if (Math.abs(r.x - a.x) < mergeX && Math.abs(r.y - a.y) < mergeY) {
        s.groups[g - 1].count++;
        continue;
      }
    }
    const grp = groupAt(s, g++);
    grp.start = i;
    grp.count = 1;
  }
  // The rim is a loop: the last group may run on into the first, across the top-left corner.
  if (g > 1) {
    const a = s.raw[0];
    const b = s.raw[n - 1];
    if (Math.abs(b.x - a.x) < mergeX && Math.abs(b.y - a.y) < mergeY) {
      const first = s.groups[0];
      const last = s.groups[g - 1];
      first.start = last.start;
      first.count += last.count;
      g--;
    }
  }
  // Over the limit: merge the closest pair of neighbours (the last and the first count as neighbours), until it holds.
  while (g > maxChips && g > 1) {
    let at = 0;
    let best = Infinity;
    for (let i = 0; i < g; i++) {
      const a = s.raw[s.groups[i].start];
      const b = s.raw[s.groups[(i + 1) % g].start];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < best) {
        best = d;
        at = i;
      }
    }
    const next = (at + 1) % g;
    const a = s.groups[at];
    const b = s.groups[next];
    if (next > at) {
      a.count += b.count;
      for (let i = next; i < g - 1; i++) {
        s.groups[i].start = s.groups[i + 1].start;
        s.groups[i].count = s.groups[i + 1].count;
      }
    } else {
      b.start = a.start; // the last runs on into the first
      b.count += a.count;
    }
    g--;
  }

  for (let k = 0; k < g; k++) {
    const grp = s.groups[k];
    const p = outAt(s, k);
    let sin = 0;
    let cos = 0;
    let len = 0;
    for (let m = 0; m < grp.count; m++) {
      const r = s.raw[(grp.start + m) % n];
      sin += Math.sin(r.angle);
      cos += Math.cos(r.angle);
      // Nearest the view centre first.
      let pos = len++;
      while (pos > 0 && (s.dists[pos - 1] > r.dist || (s.dists[pos - 1] === r.dist && p.ids[pos - 1] > r.id))) {
        p.ids[pos] = p.ids[pos - 1];
        s.dists[pos] = s.dists[pos - 1];
        pos--;
      }
      p.ids[pos] = r.id;
      s.dists[pos] = r.dist;
    }
    p.ids.length = len;
    if (len === 1) {
      const r = s.raw[grp.start];
      p.x = r.x;
      p.y = r.y;
      p.angle = r.angle;
      continue;
    }
    // A merged pointer goes where its buildings' mean direction meets the rim. (The mean of their points would cut
    // inside the view across a corner, which the cap on phones makes common.)
    p.angle = Math.atan2(sin, cos);
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    const reach = Math.abs(dy) * hw >= Math.abs(dx) * hh ? hh / Math.abs(dy) : hw / Math.abs(dx);
    p.x = cx + dx * reach;
    p.y = cy + dy * reach;
  }
  s.out.length = g;
  return s.out;
}

/** edgePointersInto with a scratch of its own (allocates; for tests and one-off use). */
export function edgePointers(inputs: readonly EdgeInput[], view: EdgeView, opts: EdgeOptions = {}): EdgePointer[] {
  return edgePointersInto(inputs, view, opts, createEdgeScratch());
}

/** The most pointers a stage `width` px wide has room for. */
export function maxEdgeChips(width: number): number {
  return width < 480 ? 4 : width < 800 ? 6 : 10;
}

/** Below this stage width (px) a pointer shows no name, only its arrow, dot and, if merged, "+N". */
export const COMPACT_WIDTH = 480;

/**
 * Whether a building is on a `width` x `height` stage, so it needs no pointer: its roof (the anchor) is on it, or its
 * pill is at least partly (the pill rides 9-31 px above the anchor and is at least about 60 px wide, centred on it).
 */
export function isAnchorSeen(x: number, y: number, behind: boolean, width: number, height: number): boolean {
  return !behind && x >= -30 && x <= width + 30 && y >= 0 && y <= height + 31;
}

/** The most characters a pointer shows of a building's name. */
export const CHIP_NAME_MAX = 10;

/** A building's name for a pointer: at most CHIP_NAME_MAX characters, ending in an ellipsis if cut. */
export function chipName(name: string): string {
  const chars = Array.from(name.trim());
  return chars.length <= CHIP_NAME_MAX ? chars.join('') : `${chars.slice(0, CHIP_NAME_MAX - 1).join('').trimEnd()}…`;
}
