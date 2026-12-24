import { describe, expect, test } from 'vitest';
import { BUILDINGS } from '@/data/buildings';
import type { BuildingSummary } from '@/lib/map/buildings';
import { labelName, markerLabel } from '@/lib/map/markers';
import { liveDataNote } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { displayName } from '@/lib/names';
import type { Label } from '@/lib/types';

const summary = (percent: number | null, label: Label, over: Partial<BuildingSummary> = {}): BuildingSummary =>
  ({
    buildingId: 'weldon',
    name: 'D.B. Weldon Library',
    shortName: 'Weldon',
    best: { percent, label },
    views: [{ spot: { seats: 120 } }, { spot: { seats: 80 } }],
    ...over,
  }) as unknown as BuildingSummary;

describe('markerLabel', () => {
  test('with a summary: the short name, percent and status colour, and what ranks it', () => {
    expect(markerLabel('weldon', summary(42, 'Tight'))).toEqual({
      name: 'Weldon',
      percent: '42%',
      color: statusColor('Tight'),
      chance: 42,
      seats: 200,
      spoken: 'Weldon, 42% seat chance',
    });
  });

  test('before any data: the catalogue short name, no figure, ranked last', () => {
    expect(markerLabel('weldon', undefined)).toEqual({
      name: 'Weldon',
      percent: null,
      color: statusColor('Unknown'),
      chance: -1,
      seats: 0,
      spoken: 'Weldon, no seat estimate',
    });
  });

  test('0% is a figure, not a missing one', () => {
    const label = markerLabel('weldon', summary(0, 'Very unlikely'));
    expect(label.percent).toBe('0%');
    expect(label.chance).toBe(0);
  });

  test('closed says so; an unknown estimate says there is none', () => {
    const closed = markerLabel('weldon', summary(null, 'Closed'));
    expect([closed.percent, closed.chance, closed.spoken]).toEqual([null, -1, 'Weldon, closed']);
    expect(markerLabel('weldon', summary(null, 'Unknown')).spoken).toBe('Weldon, no seat estimate');
  });

  test('a building without a short name shows its official one', () => {
    expect(markerLabel('x', summary(42, 'Tight', { name: 'Somerville House', shortName: undefined })).name).toBe('Somerville House');
  });

  test('an unknown id falls back to the id', () => expect(markerLabel('nowhere', undefined).name).toBe('nowhere'));

  test('every building in the catalogue fits a label whole', () => {
    for (const b of BUILDINGS) expect(markerLabel(b.id, undefined).name, b.id).toBe(displayName(b));
  });
});

describe('labelName', () => {
  test('names up to 22 characters stay whole', () => {
    expect(labelName('Education Library')).toBe('Education Library');
    expect(labelName('Social Science Centres')).toBe('Social Science Centres'); // 22
  });

  test('a longer name is cut after a whole word', () => {
    expect(labelName('Natural Sciences Centre')).toBe('Natural Sciences…'); // 23
    expect(labelName('Ronald D. Schmeichel Building for Entrepreneurship and Innovation')).toBe('Ronald D. Schmeichel…');
    expect(labelName('Physics & Astronomy Building')).toBe('Physics & Astronomy…');
  });

  test('one very long word is cut to fit', () => {
    expect(labelName('Entrepreneurshipandinnovation')).toBe('Entrepreneurshipandinn…');
  });
});

describe('liveDataNote', () => {
  test('loading with no error', () => expect(liveDataNote(true, null)).toBe('Loading live data…'));
  test('generic failures', () => {
    expect(liveDataNote(false, null)).toBe('Live data unavailable — try again in a minute.');
    expect(liveDataNote(false, 'Live data unavailable')).toBe('Live data unavailable — try again in a minute.');
    expect(liveDataNote(false, 'Live data timed out')).toBe('Live data unavailable — try again in a minute.');
  });
  test('an API message is shown as is', () => expect(liveDataNote(false, 'at must be from yesterday to 30 days ahead')).toBe('at must be from yesterday to 30 days ahead'));
  test('an error wins over loading', () => expect(liveDataNote(true, 'at must be from yesterday to 30 days ahead')).toBe('at must be from yesterday to 30 days ahead'));
});
