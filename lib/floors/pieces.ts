// The furniture on a floor plan: where its seats are, the boxes it is drawn with, and laying it out. No three.js here.
import { pointInPolygon } from '@/lib/map/geo';
import type { Piece, Seating, XY } from './types';

/** From the edge of a table to the middle of whoever sits at it (m). */
const REACH = 0.3;
/** How deep one bench of a booth is (m). */
const BENCH = 0.55;

/** `n` places evenly along `length`, about its middle. */
const along = (n: number, length: number): number[] => Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * length);

/** A point relative to something at (x, y), turned with it. */
function placed(x: number, y: number, turn: number, [dx, dy]: XY): XY {
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [x + dx * cos - dy * sin, y + dx * sin + dy * cos];
}

/** Where people sit, relative to the piece. */
function seatsOf([kind, , , , length, depth, seats]: Piece): XY[] {
  const front = Math.ceil(seats / 2);
  const bothSides = (off: number): XY[] => [...along(front, length).map((x): XY => [x, off]), ...along(seats - front, length).map((x): XY => [x, -off])];
  switch (kind) {
    case 'table':
      return bothSides(depth / 2 + REACH);
    case 'booth':
      return bothSides(depth / 2 - BENCH / 2);
    case 'round':
      return Array.from({ length: seats }, (_, i): XY => {
        const a = (i / seats) * 2 * Math.PI;
        return [Math.sin(a) * (length / 2 + REACH), Math.cos(a) * (length / 2 + REACH)];
      });
    case 'desk':
    case 'bar':
      return along(seats, length).map((x): XY => [x, depth / 2 + REACH]);
    default:
      return along(seats, length).map((x): XY => [x, 0]);
  }
}

/** The middle of each of a piece's seats. */
export function seatPoints(piece: Piece): XY[] {
  const [, x, y, turn] = piece;
  return seatsOf(piece).map(p => placed(x, y, turn, p));
}

export const seatsIn = (pieces: readonly Piece[]): number => pieces.reduce((sum, p) => sum + p[6], 0);

/** A box standing on the floor (or a cylinder as wide as it is long). */
export interface Box {
  part: 'seat' | 'soft' | 'top' | 'screen';
  x: number;
  y: number;
  turn: number;
  length: number;
  depth: number;
  height: number;
  round?: true;
}

const CHAIR = 0.44;
const TABLE_HEIGHT = 0.74;
const COUNTER_HEIGHT = 1;
const SOFT_HEIGHT = 0.42;
const BACK = 0.2;
const BACK_HEIGHT = 0.8;
const SCREEN = 0.06;
const SCREEN_HEIGHT = 1.2;

/** The boxes a piece is drawn with. */
export function boxesOf(piece: Piece): Box[] {
  const [kind, x, y, turn, length, depth] = piece;
  const at = (dx: number, dy: number, box: Omit<Box, 'x' | 'y' | 'turn'>): Box => {
    const [bx, by] = placed(x, y, turn, [dx, dy]);
    return { x: bx, y: by, turn, ...box };
  };
  const chairs = () => seatsOf(piece).map(([dx, dy]) => at(dx, dy, { part: 'seat', length: CHAIR, depth: CHAIR, height: CHAIR }));
  /** Something to sit on, its back towards -y (side 1) or +y (side -1). */
  const soft = (dy: number, deep: number, side: 1 | -1): Box[] => [
    at(0, dy, { part: 'soft', length, depth: deep, height: SOFT_HEIGHT }),
    at(0, dy - side * (deep - BACK) / 2, { part: 'soft', length, depth: BACK, height: BACK_HEIGHT }),
  ];
  switch (kind) {
    case 'table':
      return [at(0, 0, { part: 'top', length, depth, height: TABLE_HEIGHT }), ...chairs()];
    case 'round':
      return [at(0, 0, { part: 'top', length, depth: length, height: TABLE_HEIGHT, round: true }), ...chairs()];
    case 'desk':
      return [
        at(0, 0, { part: 'top', length, depth, height: TABLE_HEIGHT }),
        at(0, -(depth - SCREEN) / 2, { part: 'screen', length, depth: SCREEN, height: SCREEN_HEIGHT }),
        ...chairs(),
      ];
    case 'bar':
      return [at(0, 0, { part: 'top', length, depth, height: COUNTER_HEIGHT }), ...chairs()];
    case 'booth':
      return [
        ...soft(-(depth - BENCH) / 2, BENCH, 1),
        ...soft((depth - BENCH) / 2, BENCH, -1),
        at(0, 0, { part: 'top', length: length - 0.2, depth: Math.max(0.4, depth - 2 * BENCH - 0.2), height: TABLE_HEIGHT }),
      ];
    case 'chair':
      return chairs();
    default:
      // One box for the seat, however many it is for, and one for its back.
      return [{ ...soft(0, depth, 1)[0], part: 'seat' }, soft(0, depth, 1)[1]];
  }
}

/** The pieces again and again, `count` times, each time `dx` and `dy` further on. */
export function row(count: number, dx: number, dy: number, ...pieces: Piece[]): Piece[] {
  return Array.from({ length: count }, (_, i) =>
    pieces.map(([kind, x, y, ...rest]): Piece => [kind, x + i * dx, y + i * dy, ...rest]),
  ).flat();
}

/** What `fill` lays out for each kind of seating, and the space one takes up along and across the rows (m). */
const STANDARD: Record<Seating, { piece: [kind: Piece[0], length: number, depth: number, seats: number]; along: number; across: number }> = {
  tables: { piece: ['table', 2.4, 1.2, 4], along: 3.2, across: 3 },
  carrels: { piece: ['desk', 0.95, 0.65, 1], along: 1, across: 1.7 },
  booths: { piece: ['booth', 1.4, 1.9, 4], along: 1.6, across: 2.6 },
  bar: { piece: ['bar', 2.8, 0.45, 4], along: 3, across: 1.6 },
  lounge: { piece: ['armchair', 0.8, 0.8, 1], along: 1.4, across: 1.7 },
  bench: { piece: ['sofa', 2.2, 0.7, 4], along: 2.8, across: 1.8 },
  lecture: { piece: ['bar', 5.4, 0.4, 10], along: 6.2, across: 1 },
};

/** Rows are pulled apart by at most this much to spread over an area, and pushed together by at most TIGHTEST. */
const LOOSEST = 3;
const TIGHTEST = 0.85;

/**
 * Lays out `seats` seats of one kind in rows, evenly over an area: for places where the kind and number of seats are known
 * but not where each one stands. The rows run at `turn` degrees.
 */
export function fill(ring: XY[], seating: Seating, seats: number, turn = 0): Piece[] {
  const { piece: [kind, length, depth, each], along: dx, across: dy } = STANDARD[seating];
  const needed = Math.ceil(seats / each);
  // Along and across the rows instead of x and y.
  const flat = ring.map(p => placed(0, 0, -turn, p));
  const [xs, ys] = [flat.map(p => p[0]), flat.map(p => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];

  const inside = (x: number, y: number): boolean => {
    const piece: Piece = [kind, x, y, 0, length, depth, each];
    const corners: XY[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]): XY => [x + (i * length) / 2, y + (j * depth) / 2]);
    return [...corners, ...seatPoints(piece)].every(p => pointInPolygon(p, flat));
  };
  /** Every place for a piece with the rows this far apart, row by row. */
  const places = (spread: number): XY[] => {
    const cols = Math.max(1, Math.floor((x1 - x0) / (dx * spread)));
    const rows = Math.max(1, Math.floor((y1 - y0) / (dy * spread)));
    return along(rows, rows * dy * spread).flatMap(y =>
      along(cols, cols * dx * spread).map((x): XY => [(x0 + x1) / 2 + x, (y0 + y1) / 2 + y]).filter(([x, y]) => inside(x, y)));
  };
  let spread = LOOSEST;
  let found = places(spread);
  while (found.length < needed && spread > TIGHTEST) {
    spread -= 0.05;
    found = places(spread);
  }
  if (found.length < needed) throw new Error(`${seats} seats (${seating}) don't fit: room for ${found.length * each}`);
  // Leave out the ones too many, evenly.
  const chosen = along(needed, found.length).map(i => found[Math.floor(i + found.length / 2)]);
  return chosen.map(([x, y], i): Piece => {
    const [px, py] = placed(0, 0, turn, [x, y]);
    const round = (n: number) => Math.round(n * 100) / 100;
    return [kind, round(px), round(py), turn, length, depth, i < needed - 1 ? each : seats - each * (needed - 1)];
  });
}
