import { describe, expect, test } from 'vitest';
import type { BuildingSummary } from '@/lib/map/buildings';
import { markerLabel } from '@/lib/map/markers';
import { liveDataNote } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';

const summary = (percent: number | null, label: 'Tight' | 'Unknown'): BuildingSummary =>
  ({ buildingId: 'weldon', name: 'D.B. Weldon Library', best: { percent, label } }) as unknown as BuildingSummary;

describe('markerLabel', () => {
  test('without a summary: the catalogue name and a dash', () => {
    expect(markerLabel('weldon', undefined)).toEqual({ name: 'D.B. Weldon Library', percent: '—', color: statusColor('Unknown') });
  });
  test('an unknown id falls back to the id', () => expect(markerLabel('nowhere', undefined).name).toBe('nowhere'));
  test('with a summary: its name, percent and status colour', () => {
    expect(markerLabel('weldon', summary(42, 'Tight'))).toEqual({ name: 'D.B. Weldon Library', percent: '42%', color: statusColor('Tight') });
  });
  test('a summary without a percent shows a dash', () => expect(markerLabel('weldon', summary(null, 'Unknown')).percent).toBe('—'));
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
