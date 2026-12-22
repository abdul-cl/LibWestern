import { describe, expect, it } from 'vitest';
import { addDaysISO, dayTypeOf, fromTorontoLocal, torontoParts } from '@/lib/time';

describe('torontoParts', () => {
  it('converts a winter instant', () => {
    expect(torontoParts(new Date('2026-12-16T15:30:00Z'))).toEqual({
      dateISO: '2026-12-16',
      dow: 3,
      minutes: 630,
      halfHour: 21,
    });
  });
  it('rolls into the next local day after midnight', () => {
    const p = torontoParts(new Date('2026-12-17T05:30:00Z')); // 00:30 local
    expect(p.dateISO).toBe('2026-12-17');
    expect(p.minutes).toBe(30);
    expect(p.halfHour).toBe(1);
  });
  it('handles fall back 2026-11-01 (noon is EST)', () => {
    expect(torontoParts(new Date('2026-11-01T17:00:00Z')).minutes).toBe(720);
  });
  it('handles spring forward 2027-03-14 (no 02:xx local)', () => {
    expect(torontoParts(new Date('2027-03-14T06:59:00Z')).minutes).toBe(119); // 01:59 EST
    expect(torontoParts(new Date('2027-03-14T07:00:00Z')).minutes).toBe(180); // 03:00 EDT
  });
  it('reports hour 0 not 24 at local midnight', () => {
    expect(torontoParts(new Date('2026-12-17T05:00:00Z')).minutes).toBe(0);
  });
});

describe('fromTorontoLocal', () => {
  it('parses space-separated winter time', () => {
    expect(fromTorontoLocal('2026-12-16 10:00:00').toISOString()).toBe('2026-12-16T15:00:00.000Z');
  });
  it('parses T-separated summer time without seconds', () => {
    expect(fromTorontoLocal('2026-07-01T10:00').toISOString()).toBe('2026-07-01T14:00:00.000Z');
  });
  it('spring forward: 03:00 local is EDT', () => {
    expect(fromTorontoLocal('2027-03-14 03:00:00').toISOString()).toBe('2027-03-14T07:00:00.000Z');
  });
  it('spring forward: 01:30 local is still EST', () => {
    expect(fromTorontoLocal('2027-03-14 01:30').toISOString()).toBe('2027-03-14T06:30:00.000Z');
  });
  it('fall back: 12:00 local is EST', () => {
    expect(fromTorontoLocal('2026-11-01 12:00').toISOString()).toBe('2026-11-01T17:00:00.000Z');
  });
  it('fall back: 00:30 local is still EDT', () => {
    expect(fromTorontoLocal('2026-11-01 00:30').toISOString()).toBe('2026-11-01T04:30:00.000Z');
  });
  it('round-trips through torontoParts', () => {
    const p = torontoParts(fromTorontoLocal('2026-12-16 23:45'));
    expect(p.dateISO).toBe('2026-12-16');
    expect(p.minutes).toBe(23 * 60 + 45);
  });
  it('skipped hour: 02:30 on spring forward moves an hour on, to 03:30 EDT', () => {
    expect(fromTorontoLocal('2027-03-14 02:30').toISOString()).toBe('2027-03-14T07:30:00.000Z');
  });
  it('repeated hour: 01:30 on fall back is the first one (EDT)', () => {
    expect(fromTorontoLocal('2026-11-01 01:30').toISOString()).toBe('2026-11-01T05:30:00.000Z');
  });
  it('fall back: exactly 01:00 is the first one, and both 01:00 instants read back as 01:00', () => {
    expect(fromTorontoLocal('2026-11-01 01:00').toISOString()).toBe('2026-11-01T05:00:00.000Z');
    expect(torontoParts(new Date('2026-11-01T05:00:00Z')).minutes).toBe(60);
    expect(torontoParts(new Date('2026-11-01T06:00:00Z')).minutes).toBe(60);
  });
  it('rejects dates that do not exist', () => {
    expect(() => fromTorontoLocal('2026-02-30 10:00')).toThrow();
    expect(() => fromTorontoLocal('2027-02-29 10:00')).toThrow();
    expect(() => fromTorontoLocal('2026-13-01 10:00')).toThrow();
    expect(fromTorontoLocal('2028-02-29 10:00').toISOString()).toBe('2028-02-29T15:00:00.000Z');
  });
  it('accepts fractional seconds', () => {
    expect(fromTorontoLocal('2026-12-16T10:00:00.250').toISOString()).toBe('2026-12-16T15:00:00.250Z');
  });
  it('rejects malformed input', () => {
    expect(() => fromTorontoLocal('nope')).toThrow();
  });
});

describe('addDaysISO', () => {
  it('crosses year boundary', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('goes backwards and across DST dates', () => {
    expect(addDaysISO('2027-03-15', -1)).toBe('2027-03-14');
    expect(addDaysISO('2026-11-01', 1)).toBe('2026-11-02');
  });
});

describe('dayTypeOf', () => {
  it('classifies friday', () => {
    expect(dayTypeOf(torontoParts(new Date('2026-12-18T15:00:00Z')), [])).toBe('friday');
  });
  it('classifies weekday, saturday, sunday', () => {
    expect(dayTypeOf(torontoParts(new Date('2026-12-16T15:00:00Z')), [])).toBe('weekday');
    expect(dayTypeOf(torontoParts(new Date('2026-12-19T15:00:00Z')), [])).toBe('saturday');
    expect(dayTypeOf(torontoParts(new Date('2026-12-20T15:00:00Z')), [])).toBe('sunday');
  });
  it('treats a holiday as sunday', () => {
    expect(dayTypeOf(torontoParts(new Date('2026-12-25T15:00:00Z')), ['2026-12-25'])).toBe('sunday');
  });
});
