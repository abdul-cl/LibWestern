import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { coversOf } from '@/components/map/covers';
import { type Chip, createChip, createChipLayer } from '@/components/map/EdgePointers';
import { createAnchorStore } from '@/lib/map/anchors';
import type { MarkerLabel } from '@/lib/map/markers';

const LABELS: Record<string, MarkerLabel> = {
  weldon: { name: 'Weldon', percent: '82%', color: '#9cbf8e', chance: 82, seats: 900, locked: false, spoken: 'Weldon, 82% seat chance' },
  taylor: { name: 'Taylor', percent: '40%', color: '#e0b25c', chance: 40, seats: 500, locked: false, spoken: 'Taylor, 40% seat chance' },
  law: { name: 'Law Library', percent: null, color: '#746a5f', chance: -1, seats: 200, locked: false, spoken: 'Law Library, closed' },
};

/** The page's focus, as the browser keeps it: an element that is hidden cannot take it. */
const page = { activeElement: null as unknown };

interface FakeElement {
  style: Record<string, string>;
  focus(): void;
  [key: string]: unknown;
}

/** An element that records its style and text writes. `width` is what it measures. */
function element(writes: string[], width = 0, hidden: () => boolean = () => false): FakeElement {
  const attributes: Record<string, string> = {};
  const record = (what: string) => writes.push(what);
  const el: FakeElement = {
    attributes,
    offsetWidth: width,
    title: '',
    style: new Proxy({ setProperty: (key: string, value: string) => record(`${key}: ${value}`) } as unknown as Record<string, string>, {
      set: (o, key, value) => (record(`${String(key)}: ${value}`), Reflect.set(o, key, value)),
    }),
    set textContent(value: string) {
      record(`text: ${value}`);
      attributes.text = value;
    },
    setAttribute: (key: string, value: string) => (attributes[key] = value),
    toggleAttribute: (key: string, on: boolean) => (on ? (attributes[key] = '') : delete attributes[key]),
    focus: () => {
      if (!hidden()) page.activeElement = el;
    },
  };
  return el;
}

/** A chip layer over an 800 x 600 stage, ending 76px above its bottom, with a chip and a map label per building. */
function setup(ids: string[], view: Partial<Record<'offsetLeft' | 'offsetTop' | 'clientWidth' | 'clientHeight', number>> = {}, stage = { clientWidth: 800, clientHeight: 600 }) {
  const anchors = createAnchorStore();
  const chips = new Map<string, Chip>();
  const writes: Record<string, string[]> = {};
  const els: Record<string, { pin: FakeElement; button: FakeElement }> = {};
  const labelHidden = new Set<string>();
  const mapLabels = Object.fromEntries(ids.map(id => [id, element([], 0, () => labelHidden.has(id))]));
  const classes = new Set<string>();
  const add = (id: string) => {
    writes[id] = [];
    const pin = element(writes[id]);
    const button = element(writes[id], 90, () => pin.style.visibility !== 'visible');
    els[id] = { pin, button };
    chips.set(id, createChip(id, { pin, button, arrow: element(writes[id]), text: element(writes[id]) } as unknown as Parameters<typeof createChip>[1]));
  };
  ids.forEach(add);
  const layerEl = {
    offsetLeft: 0,
    offsetTop: 0,
    clientWidth: 800,
    clientHeight: 524,
    ...view,
    offsetParent: stage,
    classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) },
    parentElement: { querySelector: (q: string) => mapLabels[/data-building="(.*)"/.exec(q)?.[1] ?? ''] ?? null },
  };
  const hidden: string[] = [];
  const layer = createChipLayer(layerEl as unknown as HTMLElement, chips, anchors, id => hidden.push(id));
  const place = (id: string, x: number, y: number) => {
    anchors.setAnchor(id, { x, y, behind: false, onScreen: false });
  };
  const start = (phone = false) => {
    layer.set(new Map(ids.map(id => [id, LABELS[id]])), phone, phone);
    for (const list of Object.values(writes)) list.length = 0;
  };
  return { anchors, chips, layer, writes, els, mapLabels, labelHidden, classes, hidden, place, add, start };
}

beforeEach(() => {
  page.activeElement = null;
  vi.stubGlobal('document', page);
  vi.stubGlobal('CSS', { escape: (s: string) => s });
});
afterEach(() => vi.unstubAllGlobals());

describe('chips', () => {
  test('one appears for a building off the stage and goes when it is back, and nothing is written in between', () => {
    const { layer, place, start, writes } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    layer.update();
    expect(writes.weldon).toEqual([]); // set() laid it out already
    place('weldon', 6000, 262); // further along the same line
    layer.update();
    expect(writes.weldon).toEqual([]);
    place('weldon', 400, 300);
    layer.update();
    layer.update();
    expect(writes.weldon).toEqual(['visibility: hidden']);
  });

  test('it says the short name, and on its own needs no tooltip', () => {
    const { place, start, els } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    expect(els.weldon.button.attributes).toEqual({ 'aria-label': 'Weldon, 82% seat chance, off screen' });
    expect(els.weldon.button.title).toBe('');
  });

  test('a merged one counts its buildings and names them all, also after they change', () => {
    const { layer, place, start, els, writes } = setup(['weldon', 'taylor', 'law']);
    place('weldon', 5000, 262);
    place('taylor', 6000, 262);
    place('law', 400, 300);
    start();
    expect(els.weldon.button.attributes).toEqual({ 'aria-label': 'Weldon, 82% seat chance, off screen, and 1 more', 'data-merged': '' });
    expect(els.weldon.button.title).toBe('Weldon, Taylor');
    // Taylor comes into view as Law leaves it: still two, still led by Weldon.
    place('taylor', 400, 300);
    place('law', 6000, 262);
    layer.update();
    expect(els.weldon.button.title).toBe('Weldon, Law Library');
    expect(writes.weldon).toContain('text: +2');
  });

  test('a small stage makes them compact', () => {
    const wide = setup(['weldon']);
    wide.start();
    expect([...wide.classes]).toEqual([]);
    const narrow = setup(['weldon'], { clientWidth: 390, clientHeight: 280 }, { clientWidth: 390, clientHeight: 740 });
    narrow.start(true);
    expect([...narrow.classes]).toEqual(['is-compact']);
  });

  test('one stands in for a label whose dot an edge of the map would cut', () => {
    const { layer, place, start, els } = setup(['weldon']);
    const shown = (x: number, y: number) => {
      place('weldon', x, y);
      layer.update();
      return els.weldon.pin.style.visibility === 'visible';
    };
    place('weldon', 400, 300);
    start();
    expect([shown(6, 300), shown(794, 300), shown(400, 21), shown(400, 609)]).toEqual([false, false, false, false]);
    expect([shown(5, 300), shown(795, 300), shown(400, 20), shown(400, 610)]).toEqual([true, true, true, true]);
    // It points out past that edge.
    place('weldon', 797, 262);
    layer.update();
    expect(els.weldon.pin.style.transform).toBe('translate3d(778px, 262px, 0)');
  });

  test('on a phone a building just above the sheet is in sight, though chips keep out of that strip', () => {
    const { layer, place, start, els } = setup(['weldon'], { clientWidth: 390, clientHeight: 280 }, { clientWidth: 390, clientHeight: 740 });
    place('weldon', 200, 330); // the view ends at 280, the sheet begins at 336
    start(true);
    expect(els.weldon.pin.style.visibility).toBeUndefined();
    place('weldon', 200, 420); // under the sheet
    layer.update();
    expect(els.weldon.pin.style.visibility).toBe('visible');
  });
});

describe('a chip that hides', () => {
  test('reports it at once, so the building behind can be hovered again', () => {
    const { layer, place, start, hidden } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    expect(hidden).toEqual([]);
    place('weldon', 400, 300);
    layer.update();
    layer.update();
    expect(hidden).toEqual(['weldon']);
  });

  test("hands the focus to its building's label", () => {
    const { layer, place, start, els, mapLabels } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    els.weldon.button.focus();
    expect(page.activeElement).toBe(els.weldon.button);
    place('weldon', 400, 300);
    layer.update();
    expect(page.activeElement).toBe(mapLabels.weldon);
  });

  test('or, if another chip now stands for the building, to that one', () => {
    const { layer, place, start, els, labelHidden } = setup(['weldon', 'taylor']);
    labelHidden.add('weldon');
    labelHidden.add('taylor');
    place('weldon', 5000, 262);
    place('taylor', 400, 300);
    start();
    els.weldon.button.focus();
    place('taylor', 900, 262); // nearer than Weldon, the same way: it leads their chip
    layer.update();
    expect(els.weldon.pin.style.visibility).toBe('hidden');
    expect(page.activeElement).toBe(els.taylor.button);
  });

  test('leaves the focus alone when it is elsewhere', () => {
    const { layer, place, start } = setup(['weldon']);
    const elsewhere = {};
    place('weldon', 5000, 262);
    start();
    page.activeElement = elsewhere;
    place('weldon', 400, 300);
    layer.update();
    expect(page.activeElement).toBe(elsewhere);
  });
});

describe('under the popup', () => {
  /** Weldon's chip, on the right edge of the map from x 688 to 778, y 250 to 274, and a popup that can be laid over it. */
  function withPopup() {
    const map = setup(['weldon']);
    map.place('weldon', 5000, 262);
    map.start();
    const covers = coversOf(map.anchors);
    covers.onChange(map.layer.cover);
    const popup = {};
    const put = (left: number, right: number) => covers.put(popup, { left, top: 100, right, bottom: 400 });
    return { ...map, put, close: () => covers.put(popup, null), aside: () => 'data-covered' in (map.els.weldon.pin.attributes as object) };
  }

  test('a chip it would cut steps aside, and is back when the popup goes', () => {
    const { put, close, aside } = withPopup();
    expect(aside()).toBe(false);
    put(400, 752);
    expect(aside()).toBe(true);
    close();
    expect(aside()).toBe(false);
  });

  test('one beside it stays, and it follows the popup as the map moves', () => {
    const { put, aside, layer } = withPopup();
    put(300, 652);
    expect(aside()).toBe(false);
    put(400, 752);
    layer.update();
    expect(aside()).toBe(true);
    put(300, 652);
    expect(aside()).toBe(false);
  });
});

describe('keeping track', () => {
  test('a chip that is taken away and comes back starts afresh', () => {
    const { layer, chips, add, place, start, writes, els } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    chips.delete('weldon');
    layer.update();
    expect(writes.weldon).toEqual([]);
    add('weldon');
    layer.update();
    expect(els.weldon.pin.style.visibility).toBe('visible');
    expect(writes.weldon).toContain('text: Weldon');
  });

  test('the labels are told where the chips are, in stage px', () => {
    const { anchors, layer, place, start } = setup(['weldon'], { offsetLeft: 40, offsetTop: 34, clientWidth: 760, clientHeight: 490 });
    place('weldon', 5000, 279); // level with the middle of the layer
    start();
    expect(anchors.rim().chips.map(({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round))).toEqual([[688, 267, 778, 291]]);
    place('weldon', 400, 300);
    layer.update();
    expect(anchors.rim().chips).toEqual([]);
  });

  test('and on a phone, where the sheet begins', () => {
    const phone = setup(['weldon'], { clientWidth: 390, clientHeight: 280 }, { clientWidth: 390, clientHeight: 740 });
    phone.start(true);
    expect(phone.anchors.rim().bottom).toBe(336); // the strip for Reset view is still map
    const desktop = setup(['weldon']);
    desktop.start();
    expect(desktop.anchors.rim().bottom).toBe(Infinity);
  });

  test('and what else lies over the map, at once when that changes between frames', () => {
    const { anchors, layer, place, start } = setup(['weldon']);
    place('weldon', 5000, 262);
    start();
    const covers = coversOf(anchors);
    covers.onChange(layer.cover);
    const laidOut = vi.fn();
    anchors.onRim(laidOut);
    const popup = {};
    const box = { left: 100, top: 100, right: 452, bottom: 400 };
    covers.put(popup, box);
    expect(laidOut).toHaveBeenCalledTimes(1);
    expect(anchors.rim().chips).toHaveLength(2);
    expect(anchors.rim().chips).toContain(box);
    layer.update();
    expect(anchors.rim().chips).toContain(box);
    covers.put(popup, null);
    expect(anchors.rim().chips).toHaveLength(1);
  });

  test('a hidden layer (the sheet covers the whole map) shows none', () => {
    const { anchors, place, start } = setup(['weldon'], { clientWidth: 0, clientHeight: 0 });
    place('weldon', 5000, 262);
    start();
    expect(anchors.rim().chips).toEqual([]);
  });

  test('a chip measured while hidden keeps its last width', () => {
    const { layer, chips, els, start } = setup(['weldon']);
    start();
    els.weldon.button.offsetWidth = 0;
    layer.remeasure();
    expect(chips.get('weldon')?.input.width).toBe(90);
  });
});
