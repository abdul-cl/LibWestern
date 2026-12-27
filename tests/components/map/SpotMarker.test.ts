import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import SpotMarker, { placePin } from '@/components/map/SpotMarker';
import type { MarkerLabel } from '@/lib/map/markers';

// The label only asks the scene for a frame, which a static render never does.
vi.mock('@react-three/fiber', () => ({ invalidate: () => {} }));

/** A stand-in for a pin that records every style written to it. */
function pin() {
  const writes: string[] = [];
  const style = new Proxy({} as Record<string, string>, { set: (o, key, value) => (writes.push(`${String(key)}: ${value}`), Reflect.set(o, key, value)) });
  return { el: { style } as unknown as HTMLElement, writes, take: () => writes.splice(0) };
}

const at = (x: number, y: number, behind = false) => ({ x, y, behind, onScreen: true });

describe('placePin', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('shows the pin on its anchor, on whole pixels, and then leaves it alone', () => {
    const { el, take } = pin();
    placePin(el, at(100.4, 50.6), 800, 600);
    expect(take()).toEqual(['visibility: visible', 'transform: translate3d(100px, 51px, 0)']);
    placePin(el, at(100.4, 50.6), 800, 600);
    expect(take()).toEqual([]);
  });

  test('follows a moving building exactly, and settles on a whole pixel when it stops', () => {
    const { el, take } = pin();
    placePin(el, at(100, 50), 800, 600);
    take();
    placePin(el, at(103.3, 50), 800, 600);
    expect(take()).toEqual(['transform: translate3d(103.3px, 50px, 0)']);
    placePin(el, at(103.3, 50), 800, 600);
    expect(take()).toEqual(['transform: translate3d(103px, 50px, 0)']);
  });

  test('settles during the last crawl of a pan too, when no later frame may come', () => {
    const { el, take } = pin();
    placePin(el, at(100, 50), 800, 600);
    placePin(el, at(103.3, 50), 800, 600);
    take();
    placePin(el, at(103.32, 50.01), 800, 600);
    expect(take()).toEqual(['transform: translate3d(103px, 50px, 0)']);
  });

  test('uses the pixels of a denser screen', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const { el, take } = pin();
    placePin(el, at(100.4, 50.8), 800, 600);
    expect(take()).toContain('transform: translate3d(100.5px, 51px, 0)');
  });

  test('hides with its building, where it cannot take the focus either, and is not moved meanwhile', () => {
    const { el, take } = pin();
    placePin(el, at(100, 50), 800, 600);
    take();
    placePin(el, at(-20, 50), 800, 600);
    expect(take()).toEqual(['visibility: hidden']);
    placePin(el, at(-60, 50), 800, 600);
    placePin(el, at(400, 300, true), 800, 600);
    expect(take()).toEqual([]);
    placePin(el, at(30, 50), 800, 600);
    expect(take()).toEqual(['visibility: visible', 'transform: translate3d(30px, 50px, 0)']);
  });

  test('shows no label whose dot an edge of the map would cut', () => {
    const shown = (x: number, y: number) => {
      const { el, take } = pin();
      placePin(el, at(x, y), 800, 600);
      return take().includes('visibility: visible');
    };
    expect([shown(6, 300), shown(794, 300), shown(400, 21), shown(400, 609)]).toEqual([true, true, true, true]);
    expect([shown(5, 300), shown(795, 300), shown(400, 20), shown(400, 610)]).toEqual([false, false, false, false]);
  });

  test('a new element for the same building starts afresh', () => {
    const [first, second] = [pin(), pin()];
    placePin(first.el, at(100, 50), 800, 600);
    placePin(second.el, at(100, 50), 800, 600);
    expect(second.take()).toEqual(['visibility: visible', 'transform: translate3d(100px, 50px, 0)']);
  });
});

describe('SpotMarker', () => {
  const weldon: MarkerLabel = { name: 'Weldon', percent: '82%', color: '#9cbf8e', chance: 82, seats: 900, locked: false, spoken: 'Weldon, 82% seat chance' };
  const handlers = { over: () => {}, out: () => {}, markerOver: () => {}, markerOut: () => {}, markerTap: () => {}, click: () => {} };
  const render = (over: Partial<ComponentProps<typeof SpotMarker>> = {}) =>
    renderToStaticMarkup(createElement(SpotMarker, { id: 'weldon', label: weldon, active: false, open: false, covered: null, handlers, pins: { current: new Map() }, ...over }));

  test('shows the name and percent, and says them in one phrase', () => {
    const html = render();
    expect(html).toContain('aria-label="Weldon, 82% seat chance"');
    expect(html).toContain('>Weldon<');
    expect(html).toContain('>82%<');
  });

  test('takes its colour from the status', () => expect(render()).toContain('--status:#9cbf8e'));

  test('without an estimate it shows the name alone, not a dash', () => {
    const html = render({ label: { ...weldon, percent: null, chance: -1, spoken: 'Weldon, closed' } });
    expect(html).toContain('>Weldon<');
    expect(html).not.toContain('—');
    expect(html).not.toContain('spot-marker__pct');
    expect(html).toContain('aria-label="Weldon, closed"');
  });

  test('has no native tooltip: the popup carries the full name', () => expect(render()).not.toContain('title='));

  test('marks the chosen building, and what its popup does to the label', () => {
    expect(render({ active: true, open: true, covered: 'pinned' })).toContain('class="spot-pin is-active is-open is-covered is-pinned"');
    expect(render({ active: true, open: true, covered: 'preview' })).toContain('class="spot-pin is-active is-open is-covered"');
    expect(render({ active: true, open: true })).toContain('class="spot-pin is-active is-open"');
  });

  test('says which building is the chosen one, not by its outline alone', () => {
    expect(render({ open: true })).toContain('aria-current="true"');
    expect(render()).not.toContain('aria-current');
  });

  test('can be found by its building, for an edge pointer to hand the focus to', () => expect(render()).toContain('data-building="weldon"'));
});
