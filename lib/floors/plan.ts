// Where things are on a floor plan, and where the plan is on campus. Pure.
import { centroid, pointInPolygon } from '@/lib/map/geo';
import type { XZ } from '@/lib/map/types';
import type { Spot } from '@/lib/types';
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

/** Which of the spots on its floor an area's seats belong to: the one it names, else the first with seats like it (in a lecture hall, or not). */
export const spotOf = <S extends Pick<Spot, 'id' | 'profile'>>(area: PlanArea, here: readonly S[]): S | undefined =>
  here.find(s => (area.spot === undefined ? (s.profile === 'lecture-hall') === (area.seating === 'lecture') : s.id === area.spot));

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

/** Floor left round the seats in the view a floor opens with (m), and the least of its width and of its depth to show. */
const ROUND_SEATS = 8;
const LEAST_SHOWN = 0.6;
/** Where that is most of its width or its depth, going closer gains little: then all of it is shown. */
const MOST = 0.75;

/** The part of a floor to open on: all of it, or, where its seats and study rooms are only in a corner, that part. */
export function partToShow({ outline, areas, rooms }: FloorPlan): readonly XY[] {
  const places = [...areas.flatMap(areaSeatPoints), ...rooms.flatMap(r => r.ring)];
  if (!places.length) return outline;
  const [across, along] = ([0, 1] as const).map(axis => {
    const ends = (points: readonly XY[]) => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))];
    const [[from, to], [first, last]] = [ends(outline), ends(places)];
    const size = Math.min(to - from, Math.max(last - first + 2 * ROUND_SEATS, (to - from) * LEAST_SHOWN));
    const start = Math.min(to - size, Math.max(from, (first + last - size) / 2));
    return { start, end: start + size, share: size / (to - from) };
  });
  if (Math.max(across.share, along.share) > MOST) return outline;
  return [[across.start, along.start], [across.end, along.start], [across.end, along.end], [across.start, along.end]];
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

/** The farthest a label can be from the nearest seat it is about (m). */
const LABEL_BESIDE = 1.6;

/** Where an area's label goes: beside its seats where the plan says so, the middle of its seats, or the seat nearest to that when the middle is empty. */
export function labelAt(area: PlanArea): XY {
  const seats = areaSeatPoints(area);
  if (area.at) {
    // Beside its seats, and no farther: from across a wall it would seem to be about something else.
    const [x, y] = area.at;
    const away = (p: XY) => Math.hypot(p[0] - x, p[1] - y);
    const seat = seats.reduce((a, b) => (away(b) < away(a) ? b : a));
    const over = 1 - Math.min(1, LABEL_BESIDE / away(seat));
    return [x + (seat[0] - x) * over, y + (seat[1] - y) * over];
  }
  if (area.room) return centroid(area.room);
  const middle: XY = [seats.reduce((s, p) => s + p[0], 0) / seats.length, seats.reduce((s, p) => s + p[1], 0) / seats.length];
  const from = (p: XY) => Math.hypot(p[0] - middle[0], p[1] - middle[1]);
  const nearest = seats.reduce((a, b) => (from(b) < from(a) ? b : a));
  return from(nearest) > BY_A_SEAT ? nearest : middle;
}
