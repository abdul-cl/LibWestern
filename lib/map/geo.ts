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

/** Building height (m) and storey count from OSM tags. */
export function heightFromTags(tags: Record<string, string>, inCampus = false): { height: number; levels: number } {
  const h = parseFloat(tags.height ?? '');
  if (Number.isFinite(h) && h > 0) return { height: h, levels: Math.max(1, Math.round(h / LEVEL_HEIGHT)) };
  const l = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(l) && l > 0) {
    const levels = Math.max(1, Math.round(l));
    return { height: levels * LEVEL_HEIGHT, levels };
  }
  const levels = INSTITUTIONAL.has(tags.building ?? '') || inCampus ? 3 : 2;
  return { height: levels * LEVEL_HEIGHT, levels };
}
