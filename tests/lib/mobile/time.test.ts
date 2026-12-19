import { describe, expect, it } from 'vitest';
import { atBounds } from '@/lib/map/time';
import { timeChipLabel, timePresets } from '@/lib/mobile/time';

// 15:07 in Toronto on Friday 18 December 2026.
const now = new Date('2026-12-18T20:07:00Z');

describe('timePresets', () => {
  it('offers 1 hour, 3 hours (rounded to 5 minutes) and tomorrow 10 AM', () => {
    expect(timePresets(now)).toEqual([
      { label: 'In 1 hour', at: '2026-12-18T16:05' },
      { label: 'In 3 hours', at: '2026-12-18T18:05' },
      { label: 'Tomorrow 10 AM', at: '2026-12-19T10:00' },
    ]);
  });

  it('rounds to the nearest 5 minutes, up and down', () => {
    expect(timePresets(new Date('2026-12-18T20:08:00Z'))[0].at).toBe('2026-12-18T16:10');
    expect(timePresets(new Date('2026-12-18T20:02:00Z'))[0].at).toBe('2026-12-18T16:00');
  });

  it('crosses midnight into the next Toronto date', () => {
    // 22:30 in Toronto
    const late = new Date('2026-12-19T03:30:00Z');
    expect(timePresets(late)).toEqual([
      { label: 'In 1 hour', at: '2026-12-18T23:30' },
      { label: 'In 3 hours', at: '2026-12-19T01:30' },
      { label: 'Tomorrow 10 AM', at: '2026-12-19T10:00' },
    ]);
  });

  it('drops presets outside the bounds', () => {
    const bounds = { min: '2026-12-17T00:00', max: '2026-12-18T17:00' };
    expect(timePresets(now, bounds)).toEqual([{ label: 'In 1 hour', at: '2026-12-18T16:05' }]);
    expect(timePresets(now, { min: '2026-12-19T00:00', max: '2026-12-20T00:00' })).toEqual([
      { label: 'Tomorrow 10 AM', at: '2026-12-19T10:00' },
    ]);
  });

  it('keeps every preset inside the real bounds', () => {
    const b = atBounds(now);
    for (const p of timePresets(now)) {
      expect(p.at >= b.min && p.at <= b.max).toBe(true);
    }
  });
});

describe('timeChipLabel', () => {
  it('is Now with no time picked', () => {
    expect(timeChipLabel(null)).toBe('Now');
  });

  it('shows the weekday and 12-hour time', () => {
    expect(timeChipLabel('2026-12-18T15:00')).toBe('Fri 3:00 PM');
    expect(timeChipLabel('2026-12-19T00:05')).toBe('Sat 12:05 AM');
    expect(timeChipLabel('2026-12-19T10:00')).toBe('Sat 10:00 AM');
  });

  it('falls back to Now for text that is not a time', () => {
    expect(timeChipLabel('nonsense')).toBe('Now');
  });
});
