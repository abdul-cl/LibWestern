// What can be wrong with a building's floor plans (data/floors). Used by floors.test.ts.
import { readFileSync } from 'node:fs';
import { BUILDINGS } from '@/data/buildings';
import { MAP_ALIASES } from '@/data/campus-overrides';
import { SPOTS } from '@/data/spots';
import { areaSeatPoints, areaSeats, spotOf, toPlan } from '@/lib/floors/plan';
import type { BuildingPlans, FloorPlan, PlanBlock, XY } from '@/lib/floors/types';
import { pointInPolygon, polygonArea } from '@/lib/map/geo';
import type { CampusData } from '@/lib/map/types';
import type { Spot } from '@/lib/types';

/** Buildings with a floor in the building next door: Taylor's Stacks stand inside the Natural Sciences Centre's walls. */
const JOINED: Record<string, string> = { taylor: 'nsc' };

const campus = JSON.parse(readFileSync(new URL('../../public/campus.json', import.meta.url), 'utf8')) as CampusData;

/** The buildings people can open on the map. */
export const MAPPED: ReadonlySet<string> = new Set(campus.buildings.flatMap(b => b.buildingId ?? []));

/** The floors a building's popup lists, with the spots and the bookable rooms the catalogue has on each. */
export function catalogueFloors(buildingId: string): Map<string, { spots: Spot[]; eids: number[] }> {
  const floors = new Map<string, { spots: Spot[]; eids: number[] }>();
  const here = SPOTS.filter(s => (MAP_ALIASES[s.buildingId] ?? s.buildingId) === buildingId);
  for (const s of here.filter(s => s.kind !== 'bookable-room')) {
    const f = floors.get(s.floor) ?? { spots: [], eids: [] };
    f.spots.push(s);
    floors.set(s.floor, f);
  }
  for (const s of here) if (s.libcal) floors.get(s.floor)?.eids.push(s.libcal.eid);
  return floors;
}

function distance([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

const toEdge = (p: XY, ring: XY[]): number => Math.min(...ring.map((a, i) => distance(p, a, ring[(i + 1) % ring.length])));

/** Inside a ring, or no more than `by` metres outside it. */
const within = (p: XY, ring: XY[], by: number): boolean => pointInPolygon(p, ring) || toEdge(p, ring) <= by;

function crosses(ring: XY[]): boolean {
  const side = (a: XY, b: XY, c: XY) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  }
  return false;
}

/** Points every metre inside a ring. */
function grid(ring: XY[]): XY[] {
  const [xs, ys] = [ring.map(p => p[0]), ring.map(p => p[1])];
  const points: XY[] = [];
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x++) for (let y = Math.min(...ys) + 0.5; y < Math.max(...ys); y++) if (pointInPolygon([x, y], ring)) points.push([x, y]);
  return points;
}

const NO_SEATS = new Set<PlanBlock['kind']>(['shelves', 'stairs', 'lift', 'washrooms', 'solid', 'void', 'room']);

function floorProblems(plan: FloorPlan, footprints: XY[][], eids: number[] | undefined): string[] {
  const out: string[] = [];
  const ringOk = (ring: XY[], what: string) => {
    if (ring.length < 3 || polygonArea(ring) < 0.5) out.push(`${what}: not a shape`);
    else if (crosses(ring)) out.push(`${what}: its outline crosses itself`);
  };
  ringOk(plan.outline, 'outline');
  const inside = grid(plan.outline);
  const off = inside.filter(p => !footprints.some(f => within(p, f, 3))).length;
  if (off > inside.length * 0.06) out.push(`outline: ${Math.round((100 * off) / inside.length)}% of it is outside the building on the campus map`);

  for (const [i, [x1, y1, x2, y2, t]] of plan.walls.entries()) {
    if (Math.hypot(x2 - x1, y2 - y1) < 0.4) out.push(`wall ${i} is shorter than 0.4 m`);
    if (!within([x1, y1], plan.outline, 1.5) || !within([x2, y2], plan.outline, 1.5)) out.push(`wall ${i} (${x1}, ${y1} to ${x2}, ${y2}) sticks out of the outline`);
    if (t !== undefined && (t < 0.05 || t > 1.2)) out.push(`wall ${i} is ${t} m thick`);
  }
  for (const [i, b] of plan.blocks.entries()) {
    const what = `block ${i} (${b.kind}${b.label ? ` ${b.label}` : ''})`;
    ringOk(b.ring, what);
    if (b.ring.some(p => !within(p, plan.outline, 1))) out.push(`${what} sticks out of the outline`);
  }

  const seats = plan.areas.map(a => areaSeatPoints(a));
  for (const [i, a] of plan.areas.entries()) {
    if (!/^[a-z0-9-]+$/.test(a.id)) out.push(`area id "${a.id}": use lower case and dashes`);
    if (plan.areas.findIndex(b => b.id === a.id || b.name === a.name) !== i) out.push(`area ${a.id}: its id or name is used twice`);
    if (a.name.length > 44) out.push(`area ${a.id}: its name is longer than 44 characters`);
    if (!seats[i].length) out.push(`area ${a.id} has no seats`);
    if (a.room) {
      ringOk(a.room, `area ${a.id}'s room`);
      const outside = seats[i].filter(p => !within(p, a.room!, 0.3)).length;
      if (outside) out.push(`area ${a.id}: ${outside} seats are outside its room`);
    }
    const lost = seats[i].filter(p => !within(p, plan.outline, 0.3)).length;
    if (lost) out.push(`area ${a.id}: ${lost} seats are outside the outline`);
    for (const b of plan.blocks.filter(b => NO_SEATS.has(b.kind))) {
      const on = seats[i].filter(p => pointInPolygon(p, b.ring) && toEdge(p, b.ring) > 0.4).length;
      if (on) out.push(`area ${a.id}: ${on} seats are on the ${b.kind}${b.label ? ` ${b.label}` : ''} at ${b.ring[0]}`);
    }
    for (let j = i + 1; j < plan.areas.length; j++) {
      const same = seats[i].filter(([x, y]) => seats[j].some(([u, v]) => Math.hypot(x - u, y - v) < 0.35)).length;
      if (same) out.push(`areas ${a.id} and ${plan.areas[j].id}: ${same} seats are in the same place`);
    }
    if (a.counted?.some(c => c <= 0 || c >= 1)) out.push(`area ${a.id}: counted shares go between 0 and 1`);
  }

  if (eids) {
    const drawn = plan.rooms.map(r => r.eid);
    const missing = eids.filter(e => !drawn.includes(e));
    const extra = drawn.filter((e, i) => !eids.includes(e) || drawn.indexOf(e) !== i);
    if (missing.length) out.push(`rooms missing: ${missing.join(', ')}`);
    if (extra.length) out.push(`rooms that aren't on this floor, or are there twice: ${extra.join(', ')}`);
  }
  for (const r of plan.rooms) {
    ringOk(r.ring, `room ${r.eid}`);
    const size = polygonArea(r.ring);
    if (size < 3 || size > 90) out.push(`room ${r.eid} is ${Math.round(size)} square metres`);
    if (r.ring.some(p => !within(p, plan.outline, 1))) out.push(`room ${r.eid} sticks out of the outline`);
    const taken = seats.flat().filter(p => pointInPolygon(p, r.ring) && toEdge(p, r.ring) > 0.3).length;
    if (taken) out.push(`room ${r.eid} has ${taken} seats of an open area in it`);
  }
  if (!plan.sources.length) out.push('no sources');
  if (plan.basis !== 'sketch' && !plan.sources.some(s => s.url)) out.push('drawn from a plan, but no source has a link');
  const numbers = JSON.stringify([plan.outline, plan.walls, plan.blocks, plan.rooms]).match(/-?\d+\.\d{3,}/g);
  if (numbers) out.push(`more than 2 decimals: ${numbers.slice(0, 3).join(', ')}`);
  return out;
}

/** Everything wrong with a building's plans, floor by floor. */
export function problemsIn(plans: BuildingPlans): string[] {
  if (!BUILDINGS.some(b => b.id === plans.buildingId) || !campus.buildings.some(b => b.buildingId === plans.buildingId)) return [`${plans.buildingId}: no such building on the map`];
  const ids = [plans.buildingId, JOINED[plans.buildingId]];
  const footprints = campus.buildings.flatMap(b => (b.buildingId && ids.includes(b.buildingId) ? [b.ring.map(p => toPlan(plans.frame, p))] : []));
  const catalogue = catalogueFloors(plans.buildingId);
  const out = plans.floors.flatMap(f => floorProblems(f, footprints, catalogue.get(f.floor)?.eids).map(p => `${f.floor}: ${p}`));
  for (const f of plans.floors) if (!catalogue.has(f.floor)) out.push(`${f.floor}: no floor of this name in data/spots.ts`);
  if (new Set(plans.floors.map(f => f.floor)).size !== plans.floors.length) out.push('a floor is there twice');
  return out;
}

/** Spots with a different number of seats on their floor's plan than in the catalogue, by more than 1 in 20, and areas of no spot. */
export function seatMismatches(plans: BuildingPlans): string[] {
  const catalogue = catalogueFloors(plans.buildingId);
  return plans.floors.flatMap(f => {
    const spots = catalogue.get(f.floor)?.spots ?? [];
    const off = spots.flatMap(s => {
      const drawn = f.areas.reduce((sum, a) => sum + (spotOf(a, spots) === s ? areaSeats(a) : 0), 0);
      return Math.abs(drawn - s.seats) > s.seats / 20 ? [`${f.floor}: ${drawn} seats of ${s.id} on the plan, ${s.seats} in data/spots.ts`] : [];
    });
    return [...off, ...f.areas.filter(a => !spotOf(a, spots)).map(a => `${f.floor}: area ${a.id} belongs to no spot`)];
  });
}
