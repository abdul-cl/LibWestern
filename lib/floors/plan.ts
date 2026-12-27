// Where things are on a floor plan, and where the plan is on campus. Pure.
import { centroid, pointInPolygon } from '@/lib/map/geo';
import type { XZ } from '@/lib/map/types';
import { seatPoints, seatsIn } from './pieces';
import type { BuildingPlans, FloorPlan, PlanArea, PlanRoom, XY } from './types';

type Frame = BuildingPlans['frame'];

/** From a building's own metres to the campus map's. */
export function toWorld({ x, z, turn }: Frame, [px, py]: XY): XZ {
  const a = (turn * Math.PI) / 180;
  return [x + px * Math.cos(a) - py * Math.sin(a), z + px * Math.sin(a) + py * Math.cos(a)];
}

/** From the campus map's metres to a building's own. */
export function toPlan({ x, z, turn }: Frame, [wx, wz]: XZ): XY {
  const a = (turn * Math.PI) / 180;
  const dx = wx - x;
  const dz = wz - z;
  return [dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)];
}

/** Areas in the same place share its free seats: the open floor (''), a room, or for a lecture hall only itself. */
export const placeOf = (area: PlanArea): string => (area.seating === 'lecture' ? area.id : area.room ? String(area.room) : '');

export const areaSeats = (area: PlanArea): number => seatsIn(area.pieces);

/** Seats on a floor that any student can use. */
export const seatsOn = (plan: FloorPlan): number => plan.areas.reduce((sum, a) => sum + (a.onlyFor ? 0 : areaSeats(a)), 0);

const seatCache = new WeakMap<PlanArea, XY[]>();

/** The middle of every seat in an area. */
export function areaSeatPoints(area: PlanArea): XY[] {
  let points = seatCache.get(area);
  if (!points) {
    points = area.pieces.flatMap(seatPoints);
    seatCache.set(area, points);
  }
  return points;
}

/** Half the width and half the depth of the part of the floor an area's seats take up (m). */
export function areaExtent(area: PlanArea): XY {
  const points = areaSeatPoints(area);
  const half = (axis: 0 | 1) => {
    const at = points.map(p => p[axis]);
    return (Math.max(...at) - Math.min(...at)) / 2;
  };
  return [half(0), half(1)];
}

/** A point this far from the nearest seat (m) is not in any area. */
const BY_A_SEAT = 3;

/** The area a point is in: the one whose seat is nearest, of those in the same room or, out on the floor, of those in reach. */
export function areaAt(plan: FloorPlan, p: XY): PlanArea | null {
  const inside = plan.areas.filter(a => a.room && pointInPolygon(p, a.room));
  let best: PlanArea | null = null;
  let nearest = inside.length ? Infinity : BY_A_SEAT;
  for (const area of inside.length ? inside : plan.areas) {
    if (area.room && !inside.length) continue;
    for (const [x, y] of areaSeatPoints(area)) {
      const d = Math.hypot(x - p[0], y - p[1]);
      if (d < nearest) [nearest, best] = [d, area];
    }
  }
  return best;
}

export const roomAt = (plan: FloorPlan, p: XY): PlanRoom | null => plan.rooms.find(r => pointInPolygon(p, r.ring)) ?? null;

/** Where an area's label goes: the middle of its seats, or the seat nearest to that when the middle is empty. */
export function labelAt(area: PlanArea): XY {
  if (area.at) return area.at;
  if (area.room) return centroid(area.room);
  const seats = areaSeatPoints(area);
  const middle: XY = [seats.reduce((s, p) => s + p[0], 0) / seats.length, seats.reduce((s, p) => s + p[1], 0) / seats.length];
  const from = (p: XY) => Math.hypot(p[0] - middle[0], p[1] - middle[1]);
  const nearest = seats.reduce((a, b) => (from(b) < from(a) ? b : a));
  return from(nearest) > BY_A_SEAT ? nearest : middle;
}
