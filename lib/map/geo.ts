import type { XZ } from './types';

/** Local-metre origin: D.B. Weldon Library. */
export const ORIGIN = { lat: 43.007832, lng: -81.275514 } as const;

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Equirectangular projection to metres around ORIGIN (x east, z south), rounded to 0.1 m. */
export function project(lat: number, lng: number): XZ {
  const x = (lng - ORIGIN.lng) * Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
  const z = -(lat - ORIGIN.lat) * 110540;
  return [round1(x) + 0, round1(z) + 0]; // + 0 turns -0 into 0
}

/** Signed shoelace area. */
function signedArea(ring: XZ[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function polygonArea(ring: XZ[]): number {
  return Math.abs(signedArea(ring));
}

/** Area centroid; falls back to the vertex mean for degenerate rings. */
export function centroid(ring: XZ[]): XZ {
  const a = signedArea(ring);
  if (Math.abs(a) < 1e-9) {
    const n = ring.length || 1;
    return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  }
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    const f = x1 * z2 - x2 * z1;
    cx += (x1 + x2) * f;
    cz += (z1 + z2) * f;
  }
  return [cx / (6 * a), cz / (6 * a)];
}

/** Ray casting. Points exactly on an edge may fall either way. */
export function pointInPolygon(p: XZ, ring: XZ[]): boolean {
  const [x, z] = p;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const LEVEL_HEIGHT = 3.5;
const INSTITUTIONAL = new Set(['university', 'college', 'school', 'library', 'public', 'civic']);

const METRIC = /^(\d+(?:\.\d+)?|\d+,\d{1,2})\s*(?:m|metres?|meters?)?$/i;
const IMPERIAL = /^(\d+(?:\.\d+)?|\d+,\d{1,2})\s*(?:'|\u2032|ft|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|\u2033|in)?)?$/i;
const METRES_PER_FOOT = 0.3048;

const decimal = (s: string): number => Number(s.replace(',', '.'));

/** An OSM height value in metres, or NaN. One or two digits after a comma are decimals; "1,200" is ambiguous, so junk. */
function parseHeight(value: string): number {
  const v = value.trim();
  const metric = METRIC.exec(v);
  if (metric) return decimal(metric[1]);
  const imperial = IMPERIAL.exec(v);
  if (!imperial) return NaN;
  return round((decimal(imperial[1]) + Number(imperial[2] ?? 0) / 12) * METRES_PER_FOOT);
}

/** Building height (m) and storey count from OSM tags. */
export function heightFromTags(tags: Record<string, string>, inCampus = false): { height: number; levels: number } {
  const h = parseHeight(tags.height ?? '');
  if (Number.isFinite(h) && h > 0) return { height: h, levels: Math.max(1, Math.round(h / LEVEL_HEIGHT)) };
  const l = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(l) && l > 0) {
    const levels = Math.max(1, Math.round(l));
    return { height: levels * LEVEL_HEIGHT, levels };
  }
  const levels = INSTITUTIONAL.has(tags.building ?? '') || inCampus ? 3 : 2;
  return { height: levels * LEVEL_HEIGHT, levels };
}

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

const round = (n: number): number => Math.round(n * 10) / 10 + 0;

const samePoint = (a: XZ, b: XZ): boolean => a[0] === b[0] && a[1] === b[1];

/** Sutherland-Hodgman clip of a ring to a rectangle. Returns [] when no area is left. */
export function clipPolygon(ring: XZ[], r: Rect): XZ[] {
  type Edge = { inside: (p: XZ) => boolean; cut: (a: XZ, b: XZ) => XZ };
  const atX = (x: number) => (a: XZ, b: XZ): XZ => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const atZ = (z: number) => (a: XZ, b: XZ): XZ => [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z];
  const edges: Edge[] = [
    { inside: (p) => p[0] >= r.minX, cut: atX(r.minX) },
    { inside: (p) => p[0] <= r.maxX, cut: atX(r.maxX) },
    { inside: (p) => p[1] >= r.minZ, cut: atZ(r.minZ) },
    { inside: (p) => p[1] <= r.maxZ, cut: atZ(r.maxZ) },
  ];
  let out = ring;
  for (const e of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (e.inside(cur)) {
        if (!e.inside(prev)) out.push(e.cut(prev, cur));
        out.push(cur);
      } else if (e.inside(prev)) out.push(e.cut(prev, cur));
    }
    if (out.length === 0) return [];
  }
  // Rounding, and cuts that land on a vertex, can make neighbours coincide (the last and first included).
  const rounded = out.map(([x, z]): XZ => [round(x), round(z)]);
  const clipped = rounded.filter((p, i) => !samePoint(p, rounded[(i + 1) % rounded.length]));
  return clipped.length >= 3 && polygonArea(clipped) > 0 ? clipped : [];
}

/** Clip a polyline to a rectangle; a line that leaves and re-enters becomes several pieces (each >= 2 points). */
export function clipLine(line: XZ[], r: Rect): XZ[][] {
  const pieces: XZ[][] = [];
  let cur: XZ[] = [];
  const flush = () => {
    if (cur.length >= 2) pieces.push(cur);
    cur = [];
  };
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i];
    const [x1, z1] = line[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    let t0 = 0;
    let t1 = 1;
    const tests: Array<[number, number]> = [[-dx, x0 - r.minX], [dx, r.maxX - x0], [-dz, z0 - r.minZ], [dz, r.maxZ - z0]];
    let visible = true;
    for (const [p, q] of tests) {
      if (p === 0) {
        if (q < 0) visible = false;
      } else {
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
      }
    }
    if (!visible || t0 > t1) {
      flush();
      continue;
    }
    const a: XZ = [round(x0 + t0 * dx), round(z0 + t0 * dz)];
    const b: XZ = [round(x0 + t1 * dx), round(z0 + t1 * dz)];
    if (!samePoint(a, b)) {
      const last = cur[cur.length - 1];
      if (!last || !samePoint(last, a)) {
        flush();
        cur.push(a);
      }
      cur.push(b);
    }
    if (t1 < 1) flush();
  }
  flush();
  return pieces;
}
