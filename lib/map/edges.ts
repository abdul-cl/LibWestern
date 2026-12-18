// Edge pointers: where, round the rim of the view, to point at study buildings that are out of sight. Pure geometry.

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
  /** Pointers closer than this (px) merge into one. Default 40. */
  mergePx?: number;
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

/**
 * Pointers for the inputs that are out of view (outside `view`, or behind the camera): each sits where the ray from the
 * view's centre toward the building (reversed for one behind the camera) meets the view shrunk by `inset`. Pointers
 * closer than `mergePx` become one, standing for all their buildings. Ordered round the rim clockwise from the top-left.
 */
export function edgePointers(inputs: readonly EdgeInput[], view: EdgeView, opts: EdgeOptions = {}): EdgePointer[] {
  const inset = opts.inset ?? 22;
  const mergePx = opts.mergePx ?? 40;
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const hw = Math.max(0, (view.right - view.left) / 2 - inset);
  const hh = Math.max(0, (view.bottom - view.top) / 2 - inset);

  const raw: Raw[] = [];
  for (const input of inputs) {
    const { id, x, y, behind } = input;
    if (!behind && x >= view.left && x <= view.right && y >= view.top && y <= view.bottom) continue;
    let dx = x - cx;
    let dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (behind) {
      dx = -dx;
      dy = -dy;
    }
    if (dx === 0 && dy === 0) dy = -1; // straight behind the centre: no direction to go by, point up
    const angle = Math.atan2(dy, dx);
    // Which side of the inset rectangle the ray leaves through: top/bottom unless it is flatter than the diagonal.
    const vertical = Math.abs(dy) * hw >= Math.abs(dx) * hh;
    const s = vertical ? hh / Math.abs(dy) : hw / Math.abs(dx);
    const px = cx + dx * s;
    const py = cy + dy * s;
    let t: number;
    if (vertical && dy < 0) t = px - cx + hw; // top, left to right
    else if (!vertical && dx > 0) t = 2 * hw + (py - cy + hh); // right, top to bottom
    else if (vertical) t = 2 * hw + 2 * hh + (cx + hw - px); // bottom, right to left
    else t = 4 * hw + 2 * hh + (cy + hh - py); // left, bottom to top
    raw.push({ id, dist, x: px, y: py, angle, t });
  }
  raw.sort((a, b) => a.t - b.t || a.dist - b.dist || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // Greedy, along the rim: a pointer joins the group it follows while it is near that group's first pointer.
  const groups: Raw[][] = [];
  for (const r of raw) {
    const g = groups[groups.length - 1];
    if (g && Math.hypot(r.x - g[0].x, r.y - g[0].y) < mergePx) g.push(r);
    else groups.push([r]);
  }
  // The rim is a loop: the last group may run on into the first, across the top-left corner.
  if (groups.length > 1) {
    const first = groups[0];
    const last = groups[groups.length - 1];
    if (Math.hypot(last[last.length - 1].x - first[0].x, last[last.length - 1].y - first[0].y) < mergePx) {
      groups.pop();
      first.push(...last);
    }
  }
  return groups.map(g => {
    let x = 0;
    let y = 0;
    let sin = 0;
    let cos = 0;
    for (const r of g) {
      x += r.x;
      y += r.y;
      sin += Math.sin(r.angle);
      cos += Math.cos(r.angle);
    }
    const ids = [...g].sort((a, b) => a.dist - b.dist || (a.id < b.id ? -1 : 1)).map(r => r.id);
    return { ids, x: x / g.length, y: y / g.length, angle: g.length === 1 ? g[0].angle : Math.atan2(sin, cos) };
  });
}

/** The most characters a pointer shows of a building's name. */
export const CHIP_NAME_MAX = 10;

/** A building's name for a pointer: at most CHIP_NAME_MAX characters, ending in an ellipsis if cut. */
export function chipName(name: string): string {
  const chars = Array.from(name.trim());
  return chars.length <= CHIP_NAME_MAX ? chars.join('') : `${chars.slice(0, CHIP_NAME_MAX - 1).join('').trimEnd()}…`;
}
