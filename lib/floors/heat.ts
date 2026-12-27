// The chance of a free seat at any spot on a floor: the numbers behind the heat map. Pure.
//
// It is the site's one rule for a chance (lib/estimate): that not every place you look at is taken, when you look at as many
// as the square root of what there is. For a floor that is all its seats; here it is the places round the spot you stand at,
// which count for less the farther away they are.
import { placesPerSeat, type Taken } from './crowd';
import { areaSeatPoints, placeOf } from './plan';
import type { FloorPlan, PlanArea, PlanBlock, Wall, XY } from './types';

/** A free seat this far away (m) is worth about a third (1/e) of one right here. */
const REACH = 6;
/** Farther than this (m) it is worth nothing. */
const CUT = 2.5 * REACH;
/** Colour covers the floor up to this far from a seat (m), and is gone at the second. */
const FADE: [full: number, gone: number] = [1.6, 4.2];
/** Points per metre. The colours are smooth, so few will do. */
const PER_METRE = 3;

/** What a seat `d2` metres away (squared) is worth to someone. */
const worth = (d2: number): number => (d2 > CUT * CUT ? 0 : Math.exp(-d2 / (REACH * REACH)));

const chance = (places: number, logs: number): number => (places > 0 ? 1 - Math.exp(Math.sqrt(places) * (logs / places)) : 0);

const logOf = (taken: number): number => Math.log(Math.max(taken, 1e-3));

// ---- By area ----

const nearCache = new WeakMap<FloorPlan, Float32Array[]>();

/** For each area, the places in reach of each of its seats: a row per seat, a column per area. */
function placesNear(plan: FloorPlan): Float32Array[] {
  let near = nearCache.get(plan);
  if (!near) {
    const seats = plan.areas.map(areaSeatPoints);
    near = plan.areas.map((a, i) => {
      const rows = new Float32Array(seats[i].length * plan.areas.length);
      seats[i].forEach(([x, y], s) => {
        plan.areas.forEach((b, j) => {
          if (placeOf(a) !== placeOf(b)) return;
          const sum = seats[j].reduce((n, [u, v]) => n + worth((u - x) ** 2 + (v - y) ** 2), 0);
          rows[s * plan.areas.length + j] = sum * placesPerSeat(b);
        });
      });
      return rows;
    });
    nearCache.set(plan, near);
  }
  return near;
}

/** The chance (0-1) of a free seat within a few steps, for each area with an estimate, by area id: the mean of its own seats. */
export function chanceByArea(plan: FloorPlan, taken: Taken): Map<string, number> {
  const near = placesNear(plan);
  // Seats that are kept for others are no help, and no sign of a crowd either.
  const logs = plan.areas.map(a => (taken.has(a.id) ? logOf(taken.get(a.id)!) : null));
  const out = new Map<string, number>();
  plan.areas.forEach((a, i) => {
    const own = taken.get(a.id);
    if (own === undefined) return;
    if (a.seating === 'lecture') {
      out.set(a.id, 1 - own); // a class has all of it or none of it
      return;
    }
    const n = plan.areas.length;
    let sum = 0;
    for (let s = 0; s < near[i].length; s += n) {
      let [places, log] = [0, 0];
      for (let j = 0; j < n; j++) {
        const each = logs[j];
        if (each === null) continue;
        places += near[i][s + j];
        log += near[i][s + j] * each;
      }
      sum += chance(places, log);
    }
    out.set(a.id, sum / (near[i].length / n));
  });
  return out;
}

// ---- By point ----

/** One area's places in reach of each point of the part of the grid it reaches. */
interface Patch {
  area: PlanArea;
  /** Whose floor its seats are on (see HeatGrid). */
  owner: number;
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  places: Float32Array;
}

/** A grid of points over a floor, ready to be given its colours for any time. */
export interface HeatGrid {
  /** Its corner (m), and its size in points. */
  x: number;
  y: number;
  cols: number;
  rows: number;
  perMetre: number;
  /** Whose floor each point is: 0 nobody's, 1 the open floor's, 2 and up a room's. */
  owner: Uint8Array;
  /** What stops a seat's colour: the floor's walls and its outline. */
  walls: Wall[];
  patches: Patch[];
}

/** Calls `visit` for each point of the grid inside a ring. */
function inside(grid: Pick<HeatGrid, 'x' | 'y' | 'cols' | 'rows'>, ring: readonly XY[], visit: (index: number) => void): void {
  for (let r = 0; r < grid.rows; r++) {
    const y = grid.y + (r + 0.5) / PER_METRE;
    const cuts: number[] = [];
    ring.forEach(([x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length];
      if (y1 > y !== y2 > y) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
    });
    cuts.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cuts.length; c += 2) {
      const from = Math.max(0, Math.ceil((cuts[c] - grid.x) * PER_METRE - 0.5));
      const to = Math.min(grid.cols - 1, Math.floor((cuts[c + 1] - grid.x) * PER_METRE - 0.5));
      for (let i = from; i <= to; i++) visit(r * grid.cols + i);
    }
  }
}

/** Nobody sits down in these, whatever is next to them. */
const NO_HEAT = new Set<PlanBlock['kind']>(['stairs', 'lift', 'washrooms', 'room', 'solid', 'void']);

const smooth = (t: number): number => t * t * (3 - 2 * t);

export function heatGrid(plan: FloorPlan): HeatGrid {
  const [xs, ys] = [plan.outline.map(p => p[0]), plan.outline.map(p => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const cols = Math.ceil((Math.max(...xs) - x) * PER_METRE);
  const rows = Math.ceil((Math.max(...ys) - y) * PER_METRE);
  const grid = { x, y, cols, rows };

  const owner = new Uint8Array(cols * rows);
  inside(grid, plan.outline, i => (owner[i] = 1));
  for (const b of plan.blocks) if (NO_HEAT.has(b.kind)) inside(grid, b.ring, i => (owner[i] = 0));
  for (const r of plan.rooms) inside(grid, r.ring, i => (owner[i] = 0));
  const rooms = [...new Map(plan.areas.flatMap(a => (a.room ? [[String(a.room), a.room]] : []))).values()];
  rooms.forEach((ring, i) => inside(grid, ring, p => (owner[p] = i + 2)));
  const ownerOf = ({ room }: PlanArea) => (room ? rooms.findIndex(r => String(r) === String(room)) + 2 : 1);

  const patches = plan.areas.map((area): Patch => {
    const seats = areaSeatPoints(area);
    const each = placesPerSeat(area);
    const col = (px: number) => Math.floor((px - x) * PER_METRE);
    const row = (py: number) => Math.floor((py - y) * PER_METRE);
    const x0 = Math.max(0, col(Math.min(...seats.map(p => p[0])) - CUT));
    const x1 = Math.min(cols - 1, col(Math.max(...seats.map(p => p[0])) + CUT));
    const y0 = Math.max(0, row(Math.min(...seats.map(p => p[1])) - CUT));
    const y1 = Math.min(rows - 1, row(Math.max(...seats.map(p => p[1])) + CUT));
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const places = new Float32Array(w * h);
    const mine = ownerOf(area);
    // How far each column is from a seat (squared), and its share of what the seat is worth there: with the row's it makes the whole.
    const [dx2, byColumn] = [new Float32Array(cols), new Float32Array(cols)];
    for (const [sx, sy] of seats) {
      const from = Math.max(x0, col(sx - CUT));
      const to = Math.min(x1, col(sx + CUT));
      for (let c = from; c <= to; c++) {
        dx2[c] = (x + (c + 0.5) / PER_METRE - sx) ** 2;
        byColumn[c] = worth(dx2[c]);
      }
      for (let r = Math.max(y0, row(sy - CUT)); r <= Math.min(y1, row(sy + CUT)); r++) {
        const dy2 = (y + (r + 0.5) / PER_METRE - sy) ** 2;
        const byRow = each * worth(dy2);
        const [here, there] = [r * cols, (r - y0) * w - x0];
        for (let c = from; c <= to; c++) {
          const d2 = dx2[c] + dy2;
          if (owner[here + c] !== mine || d2 > CUT * CUT) continue;
          places[there + c] += byRow * byColumn[c];
        }
      }
    }
    return { area, owner: mine, x0, y0, cols: w, rows: h, places };
  });

  const walls = [...plan.walls, ...plan.outline.map(([x1, y1], i): Wall => [x1, y1, ...plan.outline[(i + 1) % plan.outline.length]])];
  return { ...grid, perMetre: PER_METRE, owner, walls, patches };
}

/** Which side of the line from a to b a point is on: the sign says it, 0 on the line. */
const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number): number => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

/** Whether a wall stands between two points. */
const between = ([x1, y1, x2, y2]: Wall, ax: number, ay: number, bx: number, by: number): boolean =>
  side(x1, y1, x2, y2, ax, ay) * side(x1, y1, x2, y2, bx, by) < 0 && side(ax, ay, bx, by, x1, y1) * side(ax, ay, bx, by, x2, y2) < 0;

/**
 * How strongly each point is coloured, 0-1: full by a seat there is an estimate for, 0 away from them and where nobody can sit.
 * A seat that is kept for others gets no colour of its own from the open ones farther off, and no colour goes through a wall.
 */
export function strengthByPoint({ x, y, cols, rows, owner, walls, patches }: HeatGrid, taken: Taken): Float32Array {
  const [full, gone] = FADE;
  const farthest = gone * gone;
  /** Squared distance (m) to the nearest seat. */
  const nearest = new Float32Array(cols * rows).fill(Infinity);
  for (const { area, owner: mine } of patches) {
    if (!taken.has(area.id)) continue;
    for (const [sx, sy] of areaSeatPoints(area)) {
      const [c0, r0] = [Math.max(0, Math.floor((sx - gone - x) * PER_METRE)), Math.max(0, Math.floor((sy - gone - y) * PER_METRE))];
      const [c1, r1] = [Math.min(cols - 1, Math.floor((sx + gone - x) * PER_METRE)), Math.min(rows - 1, Math.floor((sy + gone - y) * PER_METRE))];
      const near = walls.filter(([ax, ay, bx, by]) => Math.max(ax, bx) > sx - gone && Math.min(ax, bx) < sx + gone && Math.max(ay, by) > sy - gone && Math.min(ay, by) < sy + gone);
      for (let r = r0; r <= r1; r++) {
        const py = y + (r + 0.5) / PER_METRE;
        const dy2 = (py - sy) ** 2;
        for (let c = c0; c <= c1; c++) {
          const p = r * cols + c;
          const px = x + (c + 0.5) / PER_METRE;
          const d2 = (px - sx) ** 2 + dy2;
          if (owner[p] === mine && d2 < farthest && d2 < nearest[p] && !near.some(w => between(w, sx, sy, px, py))) nearest[p] = d2;
        }
      }
    }
  }
  return nearest.map(d2 => smooth(Math.min(1, Math.max(0, (gone - Math.sqrt(d2)) / (gone - full)))));
}

/** The chance (0-1) of a free seat within a few steps of each point of the grid, or -1 where there is no estimate to go by. */
export function chanceByPoint(grid: HeatGrid, taken: Taken): Float32Array {
  const places = new Float32Array(grid.cols * grid.rows);
  const logs = new Float32Array(grid.cols * grid.rows);
  const halls = new Float32Array(grid.cols * grid.rows).fill(-1);
  for (const { area, x0, y0, cols, rows, places: mine } of grid.patches) {
    const share = taken.get(area.id);
    if (share === undefined) continue;
    const log = logOf(share);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const n = mine[r * cols + c];
        if (n === 0) continue;
        const p = (r + y0) * grid.cols + c + x0;
        if (area.seating === 'lecture') halls[p] = 1 - share;
        else {
          places[p] += n;
          logs[p] += n * log;
        }
      }
    }
  }
  return places.map((n, p) => (n > 0 ? chance(n, logs[p]) : halls[p]));
}
