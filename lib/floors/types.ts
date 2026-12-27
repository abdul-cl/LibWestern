// Floor plan data shapes (data/floors). Pure declarations.
import type { Noise } from '@/lib/types';

/**
 * Metres in a building's own frame: x to the right, y down the page, square to its main walls. BuildingPlans.frame says how the
 * frame lies on campus. Turns are in degrees, clockwise seen from above.
 */
export type XY = [number, number];

/** A straight wall from one point to another, and how thick it is (0.25 m when left out). */
export type Wall = [x1: number, y1: number, x2: number, y2: number, thickness?: number];

/**
 * What a piece of furniture is, which decides how it looks and where its seats are.
 * table: along both long sides. round: around it. desk and bar: along the front (+y before turning). sofa, armchair and chair: on it.
 * booth: on two benches with a table between them.
 */
export type PieceKind = 'table' | 'round' | 'desk' | 'bar' | 'sofa' | 'armchair' | 'chair' | 'booth';

/** One piece of furniture: its middle, turn, length, depth and number of seats. */
export type Piece = [kind: PieceKind, x: number, y: number, turn: number, length: number, depth: number, seats: number];

/** What most of an area's seats are, which has a lot to do with how soon they fill. */
export type Seating = 'tables' | 'carrels' | 'booths' | 'bar' | 'lounge' | 'bench' | 'lecture';

/** A part of a floor with seats that fill up alike. It is wherever its furniture is. */
export interface PlanArea {
  /** Unique on its floor. */
  id: string;
  /** What it is called in lists and on the plan. */
  name: string;
  seating: Seating;
  pieces: Piece[];
  /** The walls round it, when it is a room of its own: a free seat in there is no use to someone outside, nor the other way round. */
  room?: XY[];
  /** Where its label goes, if not in the middle of its seats. */
  at?: XY;
  /** Left out when only some of the seats have them, or nobody says. */
  outlets?: 'most' | 'none';
  /** Seats by a window. */
  window?: true;
  /** Where people settle first, or last, for a reason the rest doesn't tell (on the way in, out of the way). */
  draw?: 'first' | 'last';
  /** When it isn't the floor's own. */
  noise?: Noise;
  /** Share of its seats that were taken when Western Libraries counted it: 8 to 10, 11 to 1, 2 to 4 and 5 to 7 o'clock. */
  counted?: [number, number, number, number];
  /** The spot in data/spots.ts these seats belong to, where there are several on the floor. Left out: the floor's first. */
  spot?: string;
  /** Only these people may sit here ("Social Science undergraduates"), so its seats don't count as the floor's. */
  onlyFor?: string;
  /** What else to know before going there, such as when it is open. */
  note?: string;
}

/**
 * A part of a floor without study seats. void: open to the floor below. solid: not for students, or not known.
 * room: a room students can see into or use, but not sit down in to study.
 */
export interface PlanBlock {
  kind: 'shelves' | 'stairs' | 'lift' | 'washrooms' | 'desk' | 'cafe' | 'room' | 'solid' | 'void';
  ring: XY[];
  label?: string;
  /** Which way rows of shelves run (0: along x). */
  turn?: number;
}

/** A study room that can be booked. */
export interface PlanRoom {
  /** Its LibCal id (data/rooms.generated.ts). */
  eid: number;
  ring: XY[];
  /** It is on this floor, but where exactly isn't published. */
  approx?: true;
}

/** A name for a place that isn't a block, such as an entrance. */
export interface PlanMark {
  at: XY;
  label: string;
}

export interface FloorPlan {
  /** The floor's name in data/spots.ts. */
  floor: string;
  /** What it was drawn from. furniture: a plan with the furniture on it. plan: a plan with rooms and walls. sketch: descriptions and photos. */
  basis: 'furniture' | 'plan' | 'sketch';
  outline: XY[];
  walls: Wall[];
  blocks: PlanBlock[];
  areas: PlanArea[];
  rooms: PlanRoom[];
  marks?: PlanMark[];
  /** What it was drawn from, for people to look up. */
  sources: { name: string; url?: string }[];
}

export interface BuildingPlans {
  buildingId: string;
  /** Where the frame's origin is on the campus map (lib/map/types, metres) and how far the frame is turned. */
  frame: { x: number; z: number; turn: number };
  floors: FloorPlan[];
}
