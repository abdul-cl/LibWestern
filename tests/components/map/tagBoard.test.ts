import { describe, expect, test } from 'vitest';
import { type TagBoard, tagUnder, writeTags } from '@/components/map/floor/tagBoard';
import type { Tag } from '@/lib/floors/tags';

const tag = (x: number, y: number, over: Partial<Tag> = {}): Tag => ({ x, y, full: { w: 100, h: 20 }, short: { w: 30, h: 20 }, span: Infinity, rank: 0, active: false, form: 'hidden', box: { left: 0, top: 0, right: 0, bottom: 0 }, ...over });
const view = { left: 0, top: 0, right: 400, bottom: 300 };
/** A board of these labels, each with the few parts of an element the board uses. */
const board = (tags: Record<string, Tag>): TagBoard =>
  new Map(Object.entries(tags).map(([key, t]) => [key, { el: { dataset: {}, style: { transform: '' } } as unknown as HTMLElement, x: 0, z: 0, half: null, tag: t, written: { x: NaN, y: NaN } }]));

describe('writing the labels', () => {
  test('puts each where it belongs, on whole pixels, and says how much of it shows', () => {
    const b = board({ a: tag(100.3, 50.4), b: tag(110, 52, { rank: -1 }) });
    writeTags(b, view);
    const [a, hidden] = [b.get('a')!.el, b.get('b')!.el];
    expect(a.dataset.form).toBe('full');
    expect(a.style.transform).toMatch(/^translate3d\(\d+px, \d+px, 0\)$/);
    expect(hidden.dataset.form).toBe('hidden');
    expect(hidden.style.transform).toBe('');
  });

  test('leaves the page alone when nothing has moved', () => {
    const b = board({ a: tag(100, 50) });
    writeTags(b, view);
    const { el } = b.get('a')!;
    let writes = 0;
    Object.defineProperty(el.style, 'transform', { set: () => writes++, get: () => '' });
    writeTags(b, view);
    expect(writes).toBe(0);
    b.get('a')!.tag.x = 120;
    writeTags(b, view);
    expect(writes).toBe(1);
  });
});

describe('the label under a finger', () => {
  const b = board({ a: tag(100, 100), b: tag(100, 160, { short: { w: 30, h: 20 } }) });
  writeTags(b, view);

  test('is the one it is on, or misses by a little', () => {
    expect(tagUnder(b, 100, 100)).toBe('a');
    expect(tagUnder(b, 152, 100)).toBe('a');
    expect(tagUnder(b, 100, 158)).toBe('b');
    expect(tagUnder(b, 100, 130)).toBeNull();
    expect(tagUnder(b, 200, 100)).toBeNull();
  });

  test('is never one that does not show; of two, the one that matters more', () => {
    const two = board({ low: tag(100, 100, { rank: 1 }), high: tag(100, 119, { rank: 2 }) });
    writeTags(two, view);
    for (const p of two.values()) p.tag.form = 'full';
    two.get('low')!.tag.box = { left: 50, right: 150, top: 90, bottom: 110 };
    expect(tagUnder(two, 100, 109.5)).toBe('high');
    two.get('low')!.tag.active = true;
    expect(tagUnder(two, 100, 109.5)).toBe('low');
    for (const p of two.values()) p.tag.form = 'hidden';
    expect(tagUnder(two, 100, 109.5)).toBeNull();
  });
});
