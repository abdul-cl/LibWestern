import { describe, expect, test } from 'vitest';
import { STATIC_SCHEDULES } from '@/data/hours';
import { openState, staticLookup, type HoursLookup, type StaticSchedule } from '@/lib/hours';
import { fromTorontoLocal } from '@/lib/time';

const L = fromTorontoLocal;
const weldon: HoursLookup = () => [{ from: '08:00', to: '01:00' }];

describe('openState', () => {
  test('past midnight: 00:30 Tuesday counts as open via Monday interval', () => {
    const s = openState(weldon, L('2026-12-15 00:30'));
    expect(s).toMatchObject({ known: true, open: true });
    expect(s.closesAt).toEqual(L('2026-12-15 01:00'));
  });

  test('closed at 03:00, opens at 08:00 the same day', () => {
    expect(openState(weldon, L('2026-12-15 03:00'))).toMatchObject({
      open: false,
      known: true,
      opensAt: L('2026-12-15 08:00'),
    });
  });

  test('open during the day, closes at 01:00 next day', () => {
    const s = openState(weldon, L('2026-12-15 12:00'));
    expect(s.open).toBe(true);
    expect(s.closesAt).toEqual(L('2026-12-16 01:00'));
  });

  test('what never closes has no closing time, unless it closes for a holiday soon', () => {
    const anyHour = staticLookup(STATIC_SCHEDULES['any-hour']);
    expect(openState(anyHour, L('2027-01-19 23:30'))).toEqual({ known: true, open: true });
    const before = openState(anyHour, L('2026-12-15 12:00'));
    expect(before.closesAt!.getTime()).toBeLessThan(L('2026-12-29 00:00').getTime());
    expect(openState(anyHour, before.closesAt!).open).toBe(false);
  });

  test('boundaries: open at the opening instant, closed at the closing instant', () => {
    expect(openState(weldon, L('2026-12-15 08:00')).open).toBe(true);
    expect(openState(weldon, L('2026-12-15 01:00')).open).toBe(false);
  });

  test('DST fall-back night (2026-11-01) is still open at 00:30', () => {
    const s = openState(weldon, L('2026-11-01 00:30'));
    expect(s.open).toBe(true);
    expect(s.closesAt!.getTime()).toBeGreaterThan(L('2026-11-01 00:30').getTime());
  });

  test('fall-back night: a 01:00 closing is the first 01:00', () => {
    const before = new Date('2026-11-01T04:59:00Z');
    expect(openState(weldon, before)).toMatchObject({ open: true, closesAt: new Date('2026-11-01T05:00:00Z') });
    expect(openState(weldon, new Date('2026-11-01T05:00:00Z')).open).toBe(false);
  });

  test('DST spring-forward night (2027-03-14): open at 00:30, closed at 01:30, opens 08:00', () => {
    const s = openState(weldon, L('2027-03-14 00:30'));
    expect(s.open).toBe(true);
    expect(s.closesAt).toEqual(L('2027-03-14 01:00'));
    expect(openState(weldon, L('2027-03-14 01:30'))).toMatchObject({
      open: false,
      opensAt: L('2027-03-14 08:00'),
    });
  });

  test('midnight closing ("00:00") means the end of that day', () => {
    const taylor: HoursLookup = () => [{ from: '09:00', to: '00:00' }];
    const s = openState(taylor, L('2026-12-14 23:00'));
    expect(s.open).toBe(true);
    expect(s.closesAt).toEqual(L('2026-12-15 00:00'));
    expect(openState(taylor, L('2026-12-15 00:30')).open).toBe(false);
  });

  test('all-day 00:00-24:00 is open, and closesAt skips contiguous days', () => {
    const allDay: HoursLookup = d => (d <= '2026-12-16' ? [{ from: '00:00', to: '24:00' }] : null);
    const s = openState(allDay, L('2026-12-15 12:00'));
    expect(s.open).toBe(true);
    expect(s.closesAt).toEqual(L('2026-12-17 00:00'));
  });

  test('closed all week: not open, no opensAt, but known', () => {
    const s = openState(() => null, new Date());
    expect(s).toMatchObject({ known: true, open: false });
    expect(s.opensAt).toBeUndefined();
  });

  test('unknown hours today: known is false', () => {
    expect(openState(() => 'unknown', new Date())).toMatchObject({ known: false });
  });

  test('searches up to 14 days ahead for opensAt', () => {
    const onlyLater: HoursLookup = d => (d === '2026-12-29' ? [{ from: '10:00', to: '16:00' }] : null);
    expect(openState(onlyLater, L('2026-12-15 12:00')).opensAt).toEqual(L('2026-12-29 10:00'));
    const tooFar: HoursLookup = d => (d === '2026-12-30' ? [{ from: '10:00', to: '16:00' }] : null);
    expect(openState(tooFar, L('2026-12-15 12:00')).opensAt).toBeUndefined();
  });

  test('sees past the winter break from its first day', () => {
    const at = L('2026-12-23 12:00');
    expect(openState(staticLookup(STATIC_SCHEDULES['default-academic']), at).opensAt).toEqual(L('2027-01-04 07:30'));
  });

  test('multiple intervals in a day', () => {
    const split: HoursLookup = () => [
      { from: '09:00', to: '12:00' },
      { from: '13:00', to: '17:00' },
    ];
    expect(openState(split, L('2026-12-15 12:30'))).toMatchObject({ open: false, opensAt: L('2026-12-15 13:00') });
    expect(openState(split, L('2026-12-15 10:00')).closesAt).toEqual(L('2026-12-15 12:00'));
  });
});

describe('staticLookup', () => {
  const sched: StaticSchedule = {
    id: 't',
    weekly: {
      0: null,
      1: [{ from: '07:00', to: '23:00' }],
      2: [{ from: '07:00', to: '23:00' }],
      3: [{ from: '07:00', to: '23:00' }],
      4: [{ from: '07:00', to: '23:00' }],
      5: [{ from: '07:00', to: '20:00' }],
      6: [{ from: '09:00', to: '17:00' }],
    },
    overrides: { '2026-12-25': null, '2026-12-24': [{ from: '09:00', to: '12:00' }] },
  };
  const lookup = staticLookup(sched);

  test('uses weekly by Toronto day of week', () => {
    expect(lookup('2026-12-14')).toEqual([{ from: '07:00', to: '23:00' }]); // Monday
    expect(lookup('2026-12-13')).toBeNull(); // Sunday
    expect(lookup('2026-12-19')).toEqual([{ from: '09:00', to: '17:00' }]); // Saturday
  });

  test('overrides win, including null for closed', () => {
    expect(lookup('2026-12-25')).toBeNull();
    expect(lookup('2026-12-24')).toEqual([{ from: '09:00', to: '12:00' }]);
  });
});
