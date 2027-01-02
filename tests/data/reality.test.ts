import { describe, expect, test } from 'vitest';
import { HOLIDAYS } from '@/data/calendar';
import { SPOTS } from '@/data/spots';
import { bookedAt } from '@/lib/bookings';
import { estimateSpot } from '@/lib/estimate/estimate';
import { phaseAt, weekOfClasses } from '@/lib/phase';
import { dayTypeOf, fromTorontoLocal, torontoParts } from '@/lib/time';

// What people at Western know, or have counted or written, about finding a seat. Whatever the calculation becomes, it has to agree.

/** What the site says of a spot at a Toronto time, as if it were open. */
function chance(id: string, wall: string): number {
  const at = fromTorontoLocal(wall);
  const parts = torontoParts(at);
  const spot = SPOTS.find(s => s.id === id)!;
  return estimateSpot(spot, {
    at,
    phase: phaseAt(parts.dateISO),
    week: weekOfClasses(parts.dateISO),
    dayType: dayTypeOf(parts, HOLIDAYS),
    halfHour: parts.halfHour,
    open: { known: true, open: true },
    room: bookedAt(id, at),
  }).percent!;
}

const WELDON = ['weldon-ground', 'weldon-main', 'weldon-mezzanine', 'weldon-2', 'weldon-3', 'weldon-4'];
const SSC = ['ssc-basement', 'ssc-2nd', 'ssc-3rd'];

/** [what is known, where, when, at least, at most] */
const KNOWN: [string, string[], string, number, number][] = [
  // The report this calculation was rebuilt for: 100% nearly everywhere at 3 PM on an ordinary Thursday in January.
  ['Weldon is hectic on an ordinary afternoon', WELDON, '2027-01-21 15:00', 5, 40],
  ['and more so in the middle of term', WELDON, '2027-03-04 15:00', 5, 35],
  ['and nearly hopeless in exams', WELDON, '2027-04-14 14:00', 5, 20],
  ['also on a Sunday', WELDON, '2027-04-18 14:00', 5, 25],
  // Only 11% of the seats in Weldon's renovated parts had somebody in them before ten, even in exams [Weldon22 in data/spots.ts].
  ['Weldon has seats first thing in the morning', WELDON, '2027-01-21 09:00', 85, 95],
  ['and on a Saturday in term', WELDON, '2027-01-23 14:00', 70, 95],
  ['and in reading week', WELDON, '2027-02-17 14:00', 75, 95],
  ['Taylor is as busy as Weldon', ['taylor-main', 'taylor-ground', 'taylor-lower-ground'], '2027-01-21 15:00', 5, 45],
  // "There's not a seat to be had" in prime time (an assistant dean, Western News, November 2016).
  ['Social Science is full in the middle of the day', SSC, '2027-01-21 12:30', 5, 35],
  // Students told the Libraries in November 2024 that there is no room to eat there.
  ['the UCC is packed at lunch', ['ucc-atrium', 'ucc-spoke', 'ucc-2nd-atrium'], '2027-01-21 12:30', 5, 25],
  ['the UCC is still busy at three', ['ucc-atrium', 'ucc-spoke'], '2027-01-21 15:00', 25, 65],
  // A spot is practically guaranteed (Thrive, 2021).
  ['Music has room', ['music-2'], '2027-01-21 15:00', 80, 95],
  ['there is always a spot in Physics and Astronomy', ['pab-lounge', 'pab-upper-atrium'], '2027-01-21 15:00', 80, 95],
  // Western's room calendar.
  ['the big halls have classes all day', ['middlesex-lecture-halls', 'ssc-lecture-halls', 'pab-lecture-halls'], '2027-01-21 15:00', 5, 5],
];

describe('what people at Western know', () => {
  test.each(KNOWN)('%s', (_, ids, when, least, most) => {
    for (const id of ids) {
      expect(chance(id, when), `${id} ${when}`).toBeGreaterThanOrEqual(least);
      expect(chance(id, when), `${id} ${when}`).toBeLessThanOrEqual(most);
    }
  });

  test('at three on a Thursday in term there is a choice: some places are full, some have room, and nowhere is certain', () => {
    const all = SPOTS.filter(s => s.kind !== 'bookable-room' && !s.bookAt && !s.closed).map(s => chance(s.id, '2027-01-21 15:00'));
    const share = (test: (c: number) => boolean) => all.filter(test).length / all.length;
    expect(Math.max(...all)).toBeLessThanOrEqual(95);
    expect(share(c => c >= 90)).toBeLessThan(0.4);
    expect(share(c => c <= 50)).toBeGreaterThan(0.2);
  });
});
