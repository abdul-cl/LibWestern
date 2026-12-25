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

  it('offers this morning 10 AM before 6 AM, like the overnight rule in the hours line', () => {
    // 01:30 in Toronto on Saturday 19 December 2026
    expect(timePresets(new Date('2026-12-19T06:30:00Z'))).toEqual([
      { label: 'In 1 hour', at: '2026-12-19T02:30' },
      { label: 'In 3 hours', at: '2026-12-19T04:30' },
      { label: 'This morning 10 AM', at: '2026-12-19T10:00' },
    ]);
    // 05:59 is still before 6 AM
    expect(timePresets(new Date('2026-12-19T10:59:00Z'))[2]).toEqual({ label: 'This morning 10 AM', at: '2026-12-19T10:00' });
  });

  it('offers tomorrow 10 AM from 6 AM on', () => {
    // 06:00 in Toronto
    expect(timePresets(new Date('2026-12-19T11:00:00Z'))[2]).toEqual({ label: 'Tomorrow 10 AM', at: '2026-12-20T10:00' });
  });

  it('keeps to Toronto wall time on the day the clocks go forward', () => {
    // Sunday 14 March 2027: 2 AM EST becomes 3 AM EDT. 01:30 EST is 06:30Z.
    expect(timePresets(new Date('2027-03-14T06:30:00Z'))).toEqual([
      { label: 'In 1 hour', at: '2027-03-14T03:30' },
      { label: 'In 3 hours', at: '2027-03-14T05:30' },
      { label: 'This morning 10 AM', at: '2027-03-14T10:00' },
    ]);
    // 05:30 EDT is 09:30Z (still morning); 06:00 EDT is 10:00Z (tomorrow)
    expect(timePresets(new Date('2027-03-14T09:30:00Z'))[2]).toEqual({ label: 'This morning 10 AM', at: '2027-03-14T10:00' });
    expect(timePresets(new Date('2027-03-14T10:00:00Z'))[2]).toEqual({ label: 'Tomorrow 10 AM', at: '2027-03-15T10:00' });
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
    expect(timeChipLabel('2026-12-18T15:00', now)).toBe('Fri 3 PM');
    expect(timeChipLabel('2026-12-19T00:05', now)).toBe('Sat 12:05 AM');
    expect(timeChipLabel('2026-12-24T23:59', now)).toBe('Thu 11:59 PM');
  });

  it('shows the date where a weekday could mean two days', () => {
    expect(timeChipLabel('2026-12-17T15:00', now)).toBe('Dec 17, 3 PM'); // yesterday; next Thursday is "Thu"
    expect(timeChipLabel('2026-12-25T10:30', now)).toBe('Dec 25, 10:30 AM'); // Friday, as today is
    expect(timeChipLabel('2027-01-12T14:00', now)).toBe('Jan 12, 2 PM');
  });

  it('falls back to Now for text that is not a time', () => {
    expect(timeChipLabel('nonsense')).toBe('Now');
  });
});

describe('timeChipLabel with a zone', () => {
  it('shows the Toronto time of an instant', () => {
    expect(timeChipLabel('2026-12-18T20:00:00Z', now)).toBe('Fri 3 PM');
    expect(timeChipLabel('2026-12-18T15:00-05:00', now)).toBe('Fri 3 PM');
  });
});
