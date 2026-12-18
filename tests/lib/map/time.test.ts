import { describe, expect, test } from 'vitest';
import { atBounds, bestTimeTitle, viewedAt } from '@/lib/map/time';

describe('atBounds', () => {
  test('start of yesterday to now + 30 days, in Toronto wall time', () => {
    // 2026-12-17 15:00 UTC = 10:00 EST
    expect(atBounds(new Date('2026-12-17T15:00:00Z'))).toEqual({ min: '2026-12-16T00:00', max: '2027-01-16T10:00' });
  });
  test('uses the Toronto date, not the UTC one', () => {
    // 2026-12-18 03:30 UTC = 22:30 EST on the 17th
    expect(atBounds(new Date('2026-12-18T03:30:00Z'))).toEqual({ min: '2026-12-16T00:00', max: '2027-01-16T22:30' });
  });
  test('max follows the clock across a DST change', () => {
    // 2027-03-14 12:00 UTC = 08:00 EDT (DST began that day at 2 AM); +30 days is 08:00 EDT too
    expect(atBounds(new Date('2027-03-14T12:00:00Z'))).toEqual({ min: '2027-03-13T00:00', max: '2027-04-13T08:00' });
    // 2027-02-12 12:00 UTC = 07:00 EST; +30 days lands after the change: 12:00 UTC = 08:00 EDT
    expect(atBounds(new Date('2027-02-12T12:00:00Z'))).toEqual({ min: '2027-02-11T00:00', max: '2027-03-14T08:00' });
  });
});

describe('bestTimeTitle', () => {
  test('today when no time is picked', () => expect(bestTimeTitle(null)).toBe('Best time today'));
  test('weekday and date of a picked wall time', () => {
    expect(bestTimeTitle('2027-01-04T07:30')).toBe('Best time · Mon, Jan 4');
    expect(bestTimeTitle('2026-12-17T23:59')).toBe('Best time · Thu, Dec 17');
  });
  test('an instant is read in Toronto', () => expect(bestTimeTitle('2027-01-05T03:00:00Z')).toBe('Best time · Mon, Jan 4'));
});

describe('viewedAt', () => {
  const now = new Date('2026-12-17T15:00:00Z');
  test('now when nothing is picked', () => expect(viewedAt(null, now)).toBe(now));
  test('a picked Toronto wall time', () => expect(viewedAt('2026-12-20T09:00', now).toISOString()).toBe('2026-12-20T14:00:00.000Z'));
  test('falls back to now on garbage', () => expect(viewedAt('nonsense', now)).toBe(now));
});
