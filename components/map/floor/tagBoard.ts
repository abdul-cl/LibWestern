import type { Box } from '@/lib/map/anchors';
import type { XZ } from '@/lib/map/types';
import { arrangeTags, type Tag } from '@/lib/floors/tags';

/** A label on the open floor: its element, where it is on the campus map (m), and how it lies on the screen. */
interface PlacedTag {
  el: HTMLElement;
  x: number;
  z: number;
  /** Half its place's width and depth, as two arrows on the campus map (m). Null: its label may be wider than its place. */
  half: [XZ, XZ] | null;
  tag: Tag;
  /** What was last written to the element. */
  written: { x: number; y: number };
}

/** The labels of the open floor by key: filled by FloorTags, placed by the scene in every frame it draws. */
export type TagBoard = Map<string, PlacedTag>;

/** A finger may miss a label by this much (px). */
const NEAR = 4;

/** The label at a point of the stage (px), or null. */
export function tagUnder(board: TagBoard, x: number, y: number): string | null {
  let best: string | null = null;
  let rank = -Infinity;
  for (const [key, { tag }] of board) {
    if (tag.form === 'hidden' || (tag.rank <= rank && !tag.active)) continue;
    const { box } = tag;
    if (x < box.left - NEAR || x > box.right + NEAR || y < box.top - NEAR || y > box.bottom + NEAR) continue;
    [best, rank] = [key, tag.active ? Infinity : tag.rank];
  }
  return best;
}

/** Arranges the labels, whose places on the screen are up to date, within `view` (stage px), and puts their elements there. */
export function writeTags(board: TagBoard, view: Readonly<Box>): void {
  arrangeTags([...board.values()].map(p => p.tag), view);
  for (const { el, tag, written } of board.values()) {
    if (el.dataset.form !== tag.form) el.dataset.form = tag.form;
    if (tag.form === 'hidden') continue;
    // On whole pixels, where text is sharp.
    const [x, y] = [Math.round(tag.box.left), Math.round(tag.box.top)];
    if (x === written.x && y === written.y) continue;
    written.x = x;
    written.y = y;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }
}
