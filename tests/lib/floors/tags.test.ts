import { describe, expect, it } from 'vitest';
import { arrangeTags, type Tag } from '@/lib/floors/tags';

const view = { left: 0, top: 0, right: 400, bottom: 300 };
const tag = (x: number, y: number, over: Partial<Tag> = {}): Tag => ({ x, y, full: { w: 100, h: 20 }, short: { w: 30, h: 20 }, span: Infinity, rank: 0, active: false, form: 'hidden', box: { left: 0, top: 0, right: 0, bottom: 0 }, ...over });

const forms = (...tags: Tag[]) => {
  arrangeTags(tags, view);
  return tags.map(t => t.form);
};

describe('labels on a floor plan', () => {
  it('show in full where there is room', () => {
    expect(forms(tag(100, 100), tag(100, 150), tag(300, 100))).toEqual(['full', 'full', 'full']);
  });

  it('get out of the way of the ones that matter more: shorter first, then gone', () => {
    expect(forms(tag(100, 100, { rank: 1 }), tag(175, 100, { rank: 2 }))).toEqual(['short', 'full']);
    expect(forms(tag(100, 100, { rank: 1 }), tag(120, 100, { rank: 2 }))).toEqual(['hidden', 'full']);
  });

  it('stay within their own place, or show their figure alone', () => {
    expect(forms(tag(100, 100, { span: 90 }), tag(100, 150, { span: 110 }), tag(300, 100, { span: 20, active: true }))).toEqual(['short', 'full', 'full']);
  });

  it('move in from the edge rather than being cut off by it, as long as their place is in view', () => {
    const [side, corner, out] = [tag(40, 100), tag(390, 290), tag(-1, 200)];
    expect(forms(side, corner, out)).toEqual(['full', 'full', 'hidden']);
    expect(side.box).toEqual({ left: 0, right: 100, top: 90, bottom: 110 });
    expect(corner.box).toEqual({ left: 300, right: 400, top: 280, bottom: 300 });
  });

  it('keep clear of each other where they moved to', () => {
    expect(forms(tag(10, 100, { rank: 1 }), tag(110, 100, { rank: 2 }))).toEqual(['short', 'full']);
  });

  it('always show the one pointed at, on its place, and make room for it', () => {
    const out = tag(-80, 100, { active: true });
    expect(forms(out, tag(50, 100, { rank: 9 }))).toEqual(['full', 'short']);
    expect(out.box).toEqual({ left: -80, right: 20, top: 90, bottom: 110 });
  });

  it('come back only with room to spare, so they do not flicker', () => {
    const [near, big] = [tag(100, 100, { form: 'full' }), tag(204, 100, { rank: 1, form: 'full' })];
    expect(forms(near, big)).toEqual(['full', 'full']);
    near.form = 'short';
    expect(forms(near, big)).toEqual(['short', 'full']);
    near.x = 94;
    expect(forms(near, big)).toEqual(['full', 'full']);
  });

  it('are centred on their place', () => {
    const short = tag(100, 100, { span: 40 });
    expect(forms(short)).toEqual(['short']);
    expect(short.box).toEqual({ left: 85, right: 115, top: 90, bottom: 110 });
  });
});
