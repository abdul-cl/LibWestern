import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handleTarget, isResting, PHONE_QUERY, scrollToShow, scrollTopFor, settleSheet, SHEET_BESIDE_QUERY, sheetStateAt, sheetStops, stopToShow, visibleFocusY } from '@/lib/mobile/layout';

describe('sheetStops', () => {
  it('uses the fixed peek and the half ratio on a tall stage', () => {
    expect(sheetStops(800)).toEqual({ peek: 136, half: 440, full: 800 });
  });
  it('caps the peek at 40% of a short stage', () => {
    expect(sheetStops(300)).toEqual({ peek: 120, half: 165, full: 300 });
  });
  it('peeks exactly as far as the end of the header, once that has been measured', () => {
    expect(sheetStops(800, 0, false, 117)).toEqual({ peek: 117, half: 440, full: 800 });
    expect(sheetStops(800, 34, false, 159).peek).toBe(193);
    expect(sheetStops(300, 0, false, 159).peek).toBe(120);
  });
  it('raises the peek by the bottom inset (the home indicator), so the same header shows above it', () => {
    expect(sheetStops(800, 34)).toEqual({ peek: 170, half: 440, full: 800 });
    expect(sheetStops(300, 21)).toEqual({ peek: 141, half: 165, full: 300 });
  });
  it('rounds a fractional inset and never peeks past the full height', () => {
    expect(sheetStops(800, 20.4).peek).toBe(156);
    expect(sheetStops(40, 34)).toEqual({ peek: 40, half: 40, full: 40 });
    expect(sheetStops(0, 34)).toEqual({ peek: 0, half: 0, full: 0 });
  });
});

describe('sheetStops beside the map (a phone turned sideways)', () => {
  const beside = sheetStops(279, 21, true);
  it('covers none of the map at any stop but the strip under the home indicator', () => {
    expect(beside).toEqual({ peek: 21, half: 21, full: 21 });
    expect(sheetStops(323, 0, true)).toEqual({ peek: 0, half: 0, full: 0 });
  });
  it('leaves nothing to scroll between stops', () => {
    for (const s of ['peek', 'half', 'full'] as const) expect(scrollTopFor(s, beside)).toBe(0);
  });
  it('is never full, which would hide the map controls', () => {
    expect(sheetStateAt(0, beside)).not.toBe('full');
  });
  it('puts a chosen building in the middle of the map', () => {
    expect(visibleFocusY(279, 279 - beside.half)).toBeCloseTo(0.4624, 4);
    expect(visibleFocusY(323, 323)).toBe(0.5);
  });
});

describe('the layout queries', () => {
  // The stylesheet cannot import them, and the two must agree.
  it('sheet.css puts the sheet beside the map exactly when the code does', () => {
    const css = readFileSync('app/styles/sheet.css', 'utf8').replace(/\s+/g, ' ');
    expect(css).toContain(`@media ${PHONE_QUERY} { @media ${SHEET_BESIDE_QUERY} {`);
    expect(css.match(/@media/g)).toHaveLength(2);
  });

  /** Whether a query matches a window (only the features these two use). */
  const matches = (query: string, w: number, h: number, coarse = true) =>
    query.split(', ').some(all =>
      all.split(' and ').every(f => {
        const [, edge, side, px] = /\((max|min)-(width|height): (\d+)px\)/.exec(f) ?? [];
        if (!edge) return coarse;
        const size = side === 'width' ? w : h;
        return edge === 'max' ? size <= Number(px) : size >= Number(px);
      }),
    );
  it.each([
    ['iPhone 15', 852, 393],
    ['iPhone Pro Max with the browser bars', 956, 390],
    ['iPhone SE', 667, 375],
    ['the first iPhone SE', 568, 320],
    ['a small Android', 640, 360],
  ])('%s sideways is a phone with the sheet beside the map', (_name, w, h) => {
    expect(matches(PHONE_QUERY, w, h)).toBe(true);
    expect(matches(SHEET_BESIDE_QUERY, w, h)).toBe(true);
  });
  it.each([
    ['iPhone 15', 393, 852],
    ['the largest iPhone', 440, 956],
    ['a small phone whose keyboard leaves it shorter than it is wide', 360, 300],
  ])('%s upright keeps the sheet under the map', (_name, w, h) => {
    expect(matches(PHONE_QUERY, w, h)).toBe(true);
    expect(matches(SHEET_BESIDE_QUERY, w, h)).toBe(false);
  });
  it('a short desktop window is not a phone', () => {
    expect(matches(PHONE_QUERY, 1200, 480, false)).toBe(false);
  });
});

describe('scrollTopFor', () => {
  const stops = sheetStops(800);
  it('is the stop height minus the peek', () => {
    expect(scrollTopFor('peek', stops)).toBe(0);
    expect(scrollTopFor('half', stops)).toBe(304);
    expect(scrollTopFor('full', stops)).toBe(664);
  });
});

describe('sheetStateAt', () => {
  const stops = sheetStops(800);
  it('picks the nearest stop', () => {
    expect(sheetStateAt(0, stops)).toBe('peek');
    expect(sheetStateAt(304, stops)).toBe('half');
    expect(sheetStateAt(664, stops)).toBe('full');
  });
  it('sends a tie to the lower stop', () => {
    expect(sheetStateAt(152, stops)).toBe('peek');
    expect(sheetStateAt(153, stops)).toBe('half');
  });
});

describe('isResting', () => {
  const stops = sheetStops(800);
  it('at a stop, give or take less than a pixel', () => {
    for (const top of [0, 0.6, 304, 303.4, 664]) expect(isResting(top, stops)).toBe(true);
  });
  it('not on the way between two', () => {
    for (const top of [1, 150, 306, 663]) expect(isResting(top, stops)).toBe(false);
  });
});

describe('settleSheet', () => {
  const stops = sheetStops(800);
  const top = (s: 'peek' | 'half' | 'full') => scrollTopFor(s, stops);

  it('a sheet left alone belongs wherever it comes to rest', () => {
    expect(settleSheet({ stop: 'half', gliding: false }, top('full'), stops)).toEqual({ stop: 'full', gliding: false });
    expect(settleSheet({ stop: 'half', gliding: false }, top('peek') + 0.6, stops)).toEqual({ stop: 'peek', gliding: false });
  });
  it('between stops it still belongs at the last one', () => {
    const aim = { stop: 'half', gliding: false } as const;
    expect(settleSheet(aim, top('half') + 40, stops)).toBe(aim);
  });
  it('a glide keeps its goal through its first pixel, and past any stop on the way', () => {
    const aim = { stop: 'full', gliding: true } as const;
    expect(settleSheet(aim, top('half') + 0.4, stops)).toBe(aim);
    expect(settleSheet({ stop: 'peek', gliding: true }, top('half'), stops)).toEqual({ stop: 'peek', gliding: true });
  });
  it('a glide is over once it arrives', () => {
    expect(settleSheet({ stop: 'full', gliding: true }, top('full') - 0.5, stops)).toEqual({ stop: 'full', gliding: false });
  });
  it('remembers its stop while beside the map, where its position says nothing', () => {
    // Losing its scroll range on a rotation ends in a scroll event, at 0.
    const aim = { stop: 'full', gliding: false } as const;
    expect(settleSheet(aim, 0, sheetStops(279, 21, true))).toBe(aim);
  });
  it('makes nothing new while nothing changes, as it runs every frame', () => {
    const aim = { stop: 'full', gliding: false } as const;
    expect(settleSheet(aim, top('full'), stops)).toBe(aim);
  });
});

describe('handleTarget', () => {
  it('steps peek to half, half to full, and full back to half', () => {
    expect(handleTarget('peek')).toBe('half');
    expect(handleTarget('half')).toBe('full');
    expect(handleTarget('full')).toBe('half');
  });
});

describe('stopToShow', () => {
  const stops = sheetStops(800);
  it('is the stop it is at if that shows enough, else the next one up that does', () => {
    expect(stopToShow(120, 'peek', stops)).toBe('peek');
    expect(stopToShow(440, 'peek', stops)).toBe('half');
    expect(stopToShow(441, 'half', stops)).toBe('full');
  });
  it('never lowers the sheet, and raises it no further than full', () => {
    expect(stopToShow(120, 'full', stops)).toBe('full');
    expect(stopToShow(2000, 'half', stops)).toBe('full');
  });
});

describe('scrollToShow', () => {
  it('leaves what is in sight alone', () => {
    expect(scrollToShow(0, 600, 600)).toBe(0);
    expect(scrollToShow(200, 300, 600)).toBe(0);
  });
  it('scrolls just far enough down to the end of it', () => {
    expect(scrollToShow(500, 720, 600)).toBe(120);
  });
  it('but keeps its start in sight when it is too tall', () => {
    expect(scrollToShow(500, 1400, 600)).toBe(500);
  });
  it('scrolls up to its start when that is above', () => {
    expect(scrollToShow(-40, 20, 600)).toBe(-40);
  });
});

describe('visibleFocusY', () => {
  it('is the middle of the visible map as a fraction of the stage', () => {
    expect(visibleFocusY(615, 277)).toBeCloseTo(0.2252, 4);
  });
  it('is clamped to 0.15..0.5', () => {
    expect(visibleFocusY(615, 100)).toBe(0.15);
    expect(visibleFocusY(615, 2000)).toBe(0.5);
  });
});
