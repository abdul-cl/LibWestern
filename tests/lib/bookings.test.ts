import { describe, expect, test } from 'vitest';
import { BOOKED_TERMS, type BookedTerm } from '@/data/bookings';
import { BUILDINGS } from '@/data/buildings';
import { STATIC_SCHEDULES } from '@/data/hours';
import { SPOTS } from '@/data/spots';
import { bookedAt, lessBookings } from '@/lib/bookings';
import { openState } from '@/lib/hours';
import { fromTorontoLocal, isRealDate } from '@/lib/time';

const TERM: BookedTerm = {
  first: '2027-01-04', last: '2027-04-09', breaks: [{ start: '2027-02-13', end: '2027-02-21' }],
  rooms: {
    hall: {
      weekly: { 4: [{ from: '08:30', to: '17:30' }, { from: '19:00', to: '21:00' }], 5: [{ from: '08:30', to: '14:30' }] },
      days: {
        '2027-01-28': [{ from: '18:00', to: '24:00' }],
        '2027-02-18': [{ from: '14:00', to: '17:30' }],
        '2027-03-05': [{ from: '12:00', to: '24:00' }],
        '2027-03-06': [{ from: '00:00', to: '24:00' }],
        '2027-03-07': [{ from: '00:00', to: '18:00' }],
      },
    },
  },
};
const at = (wall: string, id = 'hall') => bookedAt(id, fromTorontoLocal(wall), [TERM]);

describe('bookedAt', () => {
  test('booked, and until when', () => {
    expect(at('2027-01-21 15:00')).toEqual({ booked: true, until: fromTorontoLocal('2027-01-21 17:30') });
    expect(at('2027-01-21 08:30')).toMatchObject({ booked: true });
  });

  test('free, and until when', () => {
    expect(at('2027-01-21 17:30')).toEqual({ booked: false, until: fromTorontoLocal('2027-01-21 19:00') });
    expect(at('2027-01-21 07:00')).toEqual({ booked: false, until: fromTorontoLocal('2027-01-21 08:30') });
    expect(at('2027-01-21 21:00')).toEqual({ booked: false, until: null });
    expect(at('2027-01-23 11:00')).toEqual({ booked: false, until: null }); // a Saturday
  });

  test('a day that differs goes by its own bookings, which can run to midnight', () => {
    expect(at('2027-01-28 15:00')).toEqual({ booked: false, until: fromTorontoLocal('2027-01-28 18:00') });
    expect(at('2027-01-28 23:30')).toEqual({ booked: true, until: fromTorontoLocal('2027-01-29 00:00') });
    expect(at('2027-02-18 15:00')).toMatchObject({ booked: true }); // also in reading week
  });

  test('nothing weekly in reading week, nor on a holiday', () => {
    expect(at('2027-02-19 11:00')).toEqual({ booked: false, until: null });
    expect(at('2027-03-26 11:00')).toEqual({ booked: false, until: null }); // Good Friday
    expect(at('2027-03-19 11:00')).toMatchObject({ booked: true }); // the Friday before
  });

  test('unknown outside the terms it has, and for places that nobody books', () => {
    expect(at('2027-05-06 11:00')).toBeUndefined();
    expect(at('2027-01-21 15:00', 'other')).toBeUndefined();
  });
});

test('a booking over several days ends on the last', () => {
  const end = { booked: true, until: fromTorontoLocal('2027-03-07 18:00') };
  for (const t of ['2027-03-05 13:00', '2027-03-06 03:00', '2027-03-07 09:00']) expect(at(t), t).toEqual(end);
});

describe('lessBookings', () => {
  /** Open 9 to 5 on any day but Sunday. */
  const nineToFive = (dateISO: string) => (new Date(`${dateISO}T00:00:00Z`).getUTCDay() === 0 ? null : [{ from: '09:00', to: '17:00' }]);
  const state = (wall: string) => openState(lessBookings(nineToFive, 'hall', [TERM]), fromTorontoLocal(wall));

  test('closes the place for a booking in the middle of its day, and opens it after', () => {
    const days = { ...TERM, rooms: { hall: { weekly: { 2: [{ from: '12:00', to: '14:00' }] } } } };
    const hours = lessBookings(nineToFive, 'hall', [days]);
    expect(hours('2027-01-26')).toEqual([{ from: '09:00', to: '12:00' }, { from: '14:00', to: '17:00' }]);
    expect(openState(hours, fromTorontoLocal('2027-01-26 11:55'))).toMatchObject({ open: true, closesAt: fromTorontoLocal('2027-01-26 12:00') });
    expect(openState(hours, fromTorontoLocal('2027-01-26 12:00'))).toMatchObject({ open: false, opensAt: fromTorontoLocal('2027-01-26 14:00') });
  });

  test('a booking that outlasts the day leaves it closed until the place next opens without one', () => {
    // Booked from 8:30 to 17:30 on the Thursday and to 14:30 on the Friday.
    expect(state('2027-01-21 10:00')).toMatchObject({ open: false, opensAt: fromTorontoLocal('2027-01-22 14:30') });
    // Booked from noon on a Friday to Sunday at six: open again on the Monday.
    expect(state('2027-03-05 13:00')).toMatchObject({ open: false, opensAt: fromTorontoLocal('2027-03-08 09:00') });
  });

  test('leaves days without bookings, closed days and unknown ones as they are', () => {
    const hours = lessBookings(nineToFive, 'hall', [TERM]);
    expect(hours('2027-01-20')).toEqual([{ from: '09:00', to: '17:00' }]);
    expect(hours('2027-01-24')).toBeNull();
    expect(hours('2027-05-06')).toEqual([{ from: '09:00', to: '17:00' }]);
    expect(lessBookings(() => 'unknown', 'hall', [TERM])('2027-01-21')).toBe('unknown');
    expect(lessBookings(nineToFive, 'other', [TERM])('2027-01-21')).toEqual([{ from: '09:00', to: '17:00' }]);
  });
});

describe('BOOKED_TERMS', () => {
  const ids = SPOTS.map(s => s.id);

  test('are for places in the catalogue, on real days, with bookings in order that do not overlap', () => {
    for (const { first, last, rooms } of BOOKED_TERMS)
      for (const [id, { weekly, days = {} }] of Object.entries(rooms)) {
        expect(ids).toContain(id);
        for (const day of Object.keys(days)) expect(isRealDate(day) && day >= first && day <= last, `${id} ${day}`).toBe(true);
        for (const bookings of [...Object.values(weekly), ...Object.values(days)]) {
          const times = bookings.flatMap(b => [b.from, b.to]);
          expect(times, id).toEqual([...times].sort());
          expect(new Set(times).size, id).toBe(times.length);
        }
      }
  });

  test('the places it closes for events all close before midnight, as lessBookings needs', () => {
    for (const { rooms } of BOOKED_TERMS)
      for (const id of Object.keys(rooms)) {
        const spot = SPOTS.find(s => s.id === id)!;
        if (spot.profile === 'lecture-hall') continue;
        const hours = BUILDINGS.find(b => b.id === spot.buildingId)!.hours;
        if (hours.source !== 'static') throw new Error(`${id}: hours from the libraries' feed`);
        for (const day of Object.values(STATIC_SCHEDULES[hours.scheduleId].weekly)) for (const { from, to } of day ?? []) expect(to > from && to < '24:00', id).toBe(true);
      }
  });

  test('know every lecture hall that is not closed, on a Thursday afternoon in term', () => {
    for (const { id, closed, profile } of SPOTS) if (profile === 'lecture-hall' && !closed) expect(bookedAt(id, fromTorontoLocal('2027-01-21 15:00')), id).toMatchObject({ booked: true });
  });

  test("the Global Cafe has IGAB's atrium every Thursday", () => {
    expect(bookedAt('igab-atrium', fromTorontoLocal('2027-01-21 15:00'))).toEqual({ booked: true, until: fromTorontoLocal('2027-01-21 17:30') });
    expect(bookedAt('igab-atrium', fromTorontoLocal('2027-01-26 15:00'))).toEqual({ booked: false, until: null });
  });
});
