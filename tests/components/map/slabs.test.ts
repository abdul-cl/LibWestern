import { describe, expect, test } from 'vitest';
import { paintOf } from '@/components/map/look';
import { floorAt, slabsOf } from '@/components/map/slabs';
import type { BuildingSummary } from '@/lib/map/buildings';
import { SLAB_GAP, stackHeight } from '@/lib/map/geometry';
import { statusColor, THEME } from '@/lib/map/theme';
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
const sand = paintOf(THEME.spot);

describe('slabsOf', () => {
  test('without live data, one plain sand block', () => {
    expect(slabsOf(12, undefined)).toEqual([{ key: 'block', y: 0, rise: 0, height: 12, top: sand, wall: sand }]);
  });

  test('a single floor shows its seat chance on the roof', () => {
    expect(slabsOf(12, summary('Tight'))).toEqual([{ key: 'block', y: 0, rise: 0, height: 12, top: paint('Tight'), wall: sand }]);
  });

  test('several floors are slabs in their own colours, with a seam above each and a sand roof', () => {
    const slabs = slabsOf(12, summary('Tight', 'Filling up', 'Lots of space'));
    expect(slabs.map(s => s.wall)).toEqual([paint('Tight'), paint('Filling up'), paint('Lots of space')]);
    expect(slabs.map(s => s.top)).toEqual([paint('Tight'), paint('Filling up'), sand]);
    expect(slabs.map(s => s.y)).toEqual([0, 4, 8]);
    for (const { y, height } of slabs.slice(0, 2)) expect(y + height).toBeLessThan(y + 4);
    expect(slabs[2].y + slabs[2].height).toBeCloseTo(12, 9);
  });

  test('a closed building has no sand, so it does not look lit beside its neighbours', () => {
    for (const slab of [...slabsOf(12, summary('Closed')), ...slabsOf(12, summary('Closed', 'Closed'))]) {
      expect(slab).toMatchObject({ top: paint('Closed'), wall: paint('Closed') });
    }
    expect(slabsOf(12, summary('Lots of space', 'Closed'))[1]).toMatchObject({ top: sand, wall: paint('Closed') });
  });

  test('nor has one that is kept for others, and a floor that is has no colour of its own', () => {
    const keptFor = { who: 'Law students' };
    const mixed = summary('Tight', 'Lots of space');
    mixed.floors[1].keptFor = keptFor;
    expect(slabsOf(12, mixed).map(s => s.wall)).toEqual([paint('Tight'), paint('Unknown')]);
    expect(slabsOf(12, { ...summary('Tight'), keptFor })).toMatchObject([{ top: paint('Unknown'), wall: paint('Unknown') }]);
  });

  test('coming apart, the top slab rises to the height the anchors expect', () => {
    const slabs = slabsOf(12, summary('Tight', 'Tight', 'Tight', 'Tight'));
    expect(slabs.map(s => s.rise)).toEqual([0, SLAB_GAP, 2 * SLAB_GAP, 3 * SLAB_GAP]);
    const top = slabs[3];
    expect(top.y + top.rise + top.height).toBeCloseTo(stackHeight(12, 4, 1), 9);
  });

  test('very low floors keep most of their height', () => {
    expect(slabsOf(1, summary('Tight', 'Tight'))[0].height).toBeCloseTo(0.3, 9);
  });
});

describe('floorAt', () => {
  const stack = summary('Tight', 'Filling up', 'Lots of space');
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
