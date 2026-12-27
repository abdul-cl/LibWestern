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
      locked: false,
      color: statusColor('Tight'),
      chance: 42,
      seats: 200,
      spoken: 'Weldon, D.B. Weldon Library, 42% seat chance',
    });
  });

  test('before any data: the catalogue short name, no figure, ranked last', () => {
    expect(markerLabel('weldon', undefined)).toEqual({
      name: 'Weldon',
      percent: null,
      locked: false,
      color: statusColor('Unknown'),
      chance: -1,
      seats: 0,
      spoken: 'Weldon, D.B. Weldon Library, no seat estimate',
    });
  });

  test('0% is a figure, not a missing one', () => {
    const label = markerLabel('weldon', summary(0, 'Very unlikely'));
    expect(label.percent).toBe('0%');
    expect(label.chance).toBe(0);
  });

  test('closed says so; an unknown estimate says there is none', () => {
    const closed = markerLabel('weldon', summary(null, 'Closed'));
    expect([closed.percent, closed.chance, closed.spoken]).toEqual([null, -1, 'Weldon, D.B. Weldon Library, closed']);
    expect(markerLabel('weldon', summary(null, 'Unknown')).spoken).toBe('Weldon, D.B. Weldon Library, no seat estimate');
  });

  test('one that is kept for others shows no figure and says who it is for; closed is still closed', () => {
    const keptFor = { who: 'Law students' };
    expect(markerLabel('weldon', summary(42, 'Tight', { keptFor }))).toMatchObject({ percent: null, locked: true, chance: -1, color: statusColor('Unknown'), spoken: 'Weldon, D.B. Weldon Library, only for Law students' });
    expect(markerLabel('weldon', summary(null, 'Closed', { keptFor })).color).toBe(statusColor('Closed'));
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
  test('waiting, then failed', () => {
    expect(liveDataNote(true, null)).toBe('Loading seat estimates');
    expect(liveDataNote(false, null)).toBe("Couldn't load seat estimates");
  });
  test('a known reason wins, even while asking again', () => {
    expect(liveDataNote(false, 'Pick a time from yesterday to 30 days ahead')).toBe('Pick a time from yesterday to 30 days ahead');
    expect(liveDataNote(true, 'Pick a time from yesterday to 30 days ahead')).toBe('Pick a time from yesterday to 30 days ahead');
  });
});
