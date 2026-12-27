// Which labels on a floor plan show, how much of them and where, so that none covers another. Pure.
import { type Box, isNear } from '@/lib/map/anchors';

/** full: all of it. short: its figure or number alone. hidden: no room for either. */
export type TagForm = 'full' | 'short' | 'hidden';

/** One label, which belongs at a place on the floor (stage px). */
export interface Tag {
  x: number;
  y: number;
  /** The size of each form (px). No width: there is no such form. */
  full: { w: number; h: number };
  short: { w: number; h: number };
  /** How wide its own place is on the screen (px): in full, it stays within that. */
  span: number;
  /** Higher ones choose first. */
  rank: number;
  /** Pointed at or picked: it always shows, in full. */
  active: boolean;
  form: TagForm;
  /** Where it lies (stage px), unless it is hidden. */
  box: Box;
}

/** Labels keep this far (px) from each other. */
const GAP = 3;
/** One that shrank or went needs this much more room (px) to come back, so it doesn't flicker as the plan moves. */
const SLACK = 6;

/** The middle of a label `size` long that belongs at `at`: moved in from an edge it would stick out over, but never off its place. */
function keepIn(at: number, size: number, from: number, to: number): number {
  const half = size / 2;
  const inside = Math.min(to - half, Math.max(from + half, at));
  return Math.min(at + half, Math.max(at - half, inside));
}

function boxOf(tag: Readonly<Tag>, form: 'full' | 'short', view: Readonly<Box>): Box {
  const { w, h } = tag[form];
  const x = keepIn(tag.x, w, view.left, view.right);
  const y = keepIn(tag.y, h, view.top, view.bottom);
  return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
}

const isIn = ({ x, y }: Readonly<Tag>, view: Readonly<Box>, slack: number): boolean =>
  x >= view.left + slack && x <= view.right - slack && y >= view.top + slack && y <= view.bottom - slack;

const SIZE: Record<TagForm, number> = { hidden: 0, short: 1, full: 2 };

/**
 * Gives every label with its place in `view` its form and its box: the active one first, then by rank. Each takes the largest
 * form that is no wider than its own place and clear of those that chose before it.
 */
export function arrangeTags(tags: readonly Tag[], view: Readonly<Box>): void {
  const order = [...tags].sort((a, b) => Number(b.active) - Number(a.active) || b.rank - a.rank);
  const taken: Box[] = [];
  for (const tag of order) {
    const form = (['full', 'short'] as const).find(f => {
      if (tag[f].w <= 0) return false;
      if (tag.active) return true;
      const slack = SIZE[f] > SIZE[tag.form] ? SLACK : 0;
      if (!isIn(tag, view, slack) || (f === 'full' && tag.full.w + slack > tag.span)) return false;
      const box = boxOf(tag, f, view);
      return !taken.some(other => isNear(box, other, GAP + slack));
    });
    tag.form = form ?? 'hidden';
    if (!form) continue;
    tag.box = boxOf(tag, form, view);
    taken.push(tag.box);
  }
}
