import { describe, expect, test } from 'vitest';
import { paintOf } from '@/components/map/look';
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

/** Every colour a building shows with its floors together, and each floor's once they are apart. */
const together = (s: BuildingSummary | undefined) => new Set(slabsOf(12, s).map(slab => slab.together));
const apart = (s: BuildingSummary | undefined) => slabsOf(12, s).map(slab => slab.apart);

describe('slabsOf', () => {
  test('without live data, one block, as unknown as its label', () => {
    expect(slabsOf(12, undefined)).toEqual([{ key: 'block', y: 0, rise: 0, height: 12, together: paint('Unknown'), apart: paint('Unknown') }]);
  });

  test('a building is one colour all over, with one floor or with several: that of its label', () => {
    for (const label of ['Lots of space', 'Some space', 'Tight', 'Very unlikely', 'Closed', 'Unknown'] as const) {
      expect(together(summary(label)), label).toEqual(new Set([paint(label)]));
      expect(together(summary(label, 'Tight', 'Closed')), label).toEqual(new Set([paint(label)]));
    }
  });

  test('its floors show their own colours once they are apart', () => {
    expect(apart(summary('Lots of space', 'Tight', 'Closed'))).toEqual([paint('Lots of space'), paint('Tight'), paint('Closed')]);
    expect(apart(summary('Tight'))).toEqual([paint('Tight')]);
  });

  test('together they fill its height, one right on top of the other', () => {
    const slabs = slabsOf(12, summary('Tight', 'Some space', 'Lots of space'));
    expect(slabs.map(s => [s.y, s.height])).toEqual([[0, 4], [4, 4], [8, 4]]);
  });

  test('one that is kept for others has no colour of its own, nor has a floor that is', () => {
    const keptFor = { who: 'Law students' };
    const mixed = summary('Tight', 'Lots of space');
    mixed.floors[1].keptFor = keptFor;
    expect(together(mixed)).toEqual(new Set([paint('Tight')]));
    expect(apart(mixed)).toEqual([paint('Tight'), paint('Unknown')]);
    expect(together({ ...summary('Tight'), keptFor })).toEqual(new Set([paint('Unknown')]));
    expect(together({ ...summary('Tight', 'Tight'), keptFor })).toEqual(new Set([paint('Unknown')]));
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
