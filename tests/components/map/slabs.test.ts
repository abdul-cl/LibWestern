import { describe, expect, test } from 'vitest';
import { paintOf, shadeOf } from '@/components/map/look';
import { floorAt, sameColours, slabsOf } from '@/components/map/slabs';
import type { BuildingSummary } from '@/lib/map/buildings';
import { SLAB_GAP, stackHeight } from '@/lib/map/geometry';
import { statusColor } from '@/lib/map/theme';
import type { Estimate, Label } from '@/lib/types';

const estimate = (label: Label): Estimate => ({ status: 'open', percent: 50, label, confidence: 'low', why: [] });
const summary = (...labels: Label[]): BuildingSummary => ({
  buildingId: 'b',
  name: 'B',
  multiFloor: labels.length > 1,
  floors: labels.map((label, i) => ({ floor: `${i + 1}`, level: i, spotIds: [], estimate: estimate(label), hours: estimate(label), seats: 10 })),
  best: estimate(labels[0]),
  hours: estimate(labels[0]),
  views: [],
});
const paint = (label: Label) => paintOf(statusColor(label));
const shade = (label: Label) => shadeOf(statusColor(label));

/** The colour of each floor, bottom to top, and that of the roof over them while they are together. */
const own = (s: BuildingSummary | undefined) => slabsOf(12, s).map(slab => slab.own);
const roof = (s: BuildingSummary | undefined) => slabsOf(12, s).at(-1)!.above;

describe('slabsOf', () => {
  test('without live data, one block, as unknown as its label', () => {
    expect(slabsOf(12, undefined)).toEqual([{ key: 'block', y: 0, rise: 0, height: 12, own: paint('Unknown'), above: paint('Unknown') }]);
  });

  test('the roof is the colour of the floor under it, not of the best one', () => {
    for (const label of ['Lots of space', 'Some space', 'Tight', 'Very unlikely'] as const) {
      expect(roof(summary(label)), label).toBe(paint(label));
      expect(roof(summary('Lots of space', 'Tight', label)), label).toBe(paint(label));
    }
  });

  test('over a floor that is closed or kept for others, it is that of the next one down', () => {
    expect(roof(summary('Lots of space', 'Tight', 'Closed', 'Unknown'))).toBe(paint('Tight'));
    const kept = summary('Lots of space', 'Tight', 'Some space');
    kept.floors[2].keptFor = { who: 'Law students' };
    expect(roof(kept)).toBe(paint('Tight'));
  });

  test('a closed building is closed all over', () => {
    expect([own(summary('Closed', 'Closed')), roof(summary('Closed', 'Closed'))]).toEqual([[paint('Closed'), paint('Closed')], paint('Closed')]);
    expect(roof(summary('Unknown', 'Unknown'))).toBe(paint('Unknown'));
  });

  test('each floor has the colour of its own seat chance, up to its top edge if another is on it', () => {
    const mixed = summary('Lots of space', 'Tight', 'Closed');
    expect(own(mixed)).toEqual([paint('Lots of space'), paint('Tight'), paint('Closed')]);
    expect(slabsOf(12, mixed).map(slab => slab.above)).toEqual([paint('Lots of space'), paint('Tight'), paint('Tight')]);
    expect(own(summary('Tight'))).toEqual([paint('Tight')]);
  });

  test('together they fill its height, one right on top of the other', () => {
    const slabs = slabsOf(12, summary('Tight', 'Some space', 'Lots of space'));
    expect(slabs.map(s => [s.y, s.height])).toEqual([[0, 4], [4, 4], [8, 4]]);
  });

  test('a floor that is kept for others is a dark shade of its building, and grey when it is closed', () => {
    const mixed = summary('Tight', 'Lots of space', 'Closed');
    for (const i of [1, 2]) mixed.floors[i].keptFor = { who: 'Law students' };
    expect(own(mixed)).toEqual([paint('Tight'), shade('Tight'), paint('Closed')]);
    expect(roof(mixed)).toBe(paint('Tight'));
    const { r, g, b } = shade('Tight');
    expect([r, g, b].every((c, i) => c < paint('Tight').toArray()[i] && c > 0)).toBe(true);
    expect(r).toBeGreaterThan(b); // still the same hue
  });

  test('a building that is kept for others has no colour, on any floor', () => {
    const keptFor = { who: 'Law students' };
    const all = summary('Tight', 'Lots of space');
    for (const floor of all.floors) floor.keptFor = keptFor;
    expect([own({ ...summary('Tight'), keptFor }), roof({ ...summary('Tight'), keptFor })]).toEqual([[paint('Unknown')], paint('Unknown')]);
    expect([own({ ...all, keptFor }), roof({ ...all, keptFor })]).toEqual([[paint('Unknown'), paint('Unknown')], paint('Unknown')]);
  });

  test('coming apart, the top slab rises to the height the anchors expect', () => {
    const slabs = slabsOf(12, summary('Tight', 'Tight', 'Tight', 'Tight'));
    expect(slabs.map(s => s.rise)).toEqual([0, SLAB_GAP, 2 * SLAB_GAP, 3 * SLAB_GAP]);
    const top = slabs[3];
    expect(top.y + top.rise + top.height).toBeCloseTo(stackHeight(12, 4, 1), 9);
  });
});

describe('sameColours', () => {
  const of = (...labels: Label[]) => slabsOf(12, summary(...labels));
  test('is about what shows, so new data that says the same changes nothing', () => {
    expect(sameColours(of('Tight', 'Closed'), of('Tight', 'Closed'))).toBe(true);
    expect(sameColours(of('Tight', 'Closed'), of('Tight', 'Tight'))).toBe(false);
    expect(sameColours(of('Tight'), of('Tight', 'Tight'))).toBe(false);
    expect(sameColours(slabsOf(12, undefined), of('Tight'))).toBe(false);
  });
});

describe('floorAt', () => {
  const stack = summary('Tight', 'Some space', 'Lots of space');
  const slabs = slabsOf(12, stack);

  test('is the floor at that height, together or apart', () => {
    expect([1, 5, 9, 12].map(y => floorAt(slabs, stack, 0, y))).toEqual(['1', '2', '3', '3']);
    expect([1, 5 + SLAB_GAP, 9 + 2 * SLAB_GAP].map(y => floorAt(slabs, stack, 1, y))).toEqual(['1', '2', '3']);
  });

  test('gives the gap above a floor to that floor, and the ground to the lowest', () => {
    expect(floorAt(slabs, stack, 1, 4 + SLAB_GAP / 2)).toBe('1');
    expect(floorAt(slabs, stack, 0, -0.5)).toBe('1');
  });

  test('a building with one floor is that floor all over; one without live data has none', () => {
    expect(floorAt(slabsOf(12, summary('Tight')), summary('Tight'), 0, 7)).toBe('1');
    expect(floorAt(slabsOf(12, undefined), undefined, 0, 7)).toBeNull();
  });
});
