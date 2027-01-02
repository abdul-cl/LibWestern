import { describe, expect, test } from 'vitest';
import { formatTime, headlineSpot, hoursLine, mainSpot, roomsDate, whenWords } from '@/lib/map/panel';
import { type BuildingSummary, groupByBuilding } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';

describe('formatTime', () => {
  test('Toronto time, plain spaces', () => {
    const s = formatTime('2026-12-17T20:00:00Z');
    expect(s).toBe('3 PM');
    expect(s).not.toMatch(/[\u202f\u00a0]/);
  });
  test('summer offset', () => expect(formatTime('2026-07-01T16:30:00Z')).toBe('12:30 PM'));
  test('noon and midnight in words', () => {
    expect(formatTime('2026-12-17T17:00:00Z')).toBe('noon');
    expect(formatTime('2026-12-17T05:00:00Z')).toBe('midnight');
  });
});

function view(id: string, kind: string, floor: string, level?: number): SpotView {
  return { spot: { id, kind, floor, level }, building: { id: 'b', name: 'B' } } as unknown as SpotView;
}
const summary = (views: SpotView[]) => ({ views }) as unknown as BuildingSummary;

describe('mainSpot', () => {
  test('lowest library floor wins', () => {
    const s = summary([view('r', 'bookable-room', '1st', 0), view('f3', 'library-floor', '3rd', 2), view('f1', 'library-floor', '1st', 0), view('f2', 'library-floor', '2nd', 1)]);
    expect(mainSpot(s).spot.id).toBe('f1');
  });
  test('uses names when level missing', () => {
    expect(mainSpot(summary([view('f2', 'library-floor', '2nd'), view('g', 'library-floor', 'Ground')])).spot.id).toBe('g');
  });
  test('falls back to the first view without a library floor', () => {
    expect(mainSpot(summary([view('i1', 'informal', '1st'), view('i2', 'informal', 'Ground')])).spot.id).toBe('i1');
  });
});

describe('headlineSpot', () => {
  const at = (v: SpotView, percent: number | null) =>
    ({ ...v, estimate: { status: percent === null ? 'closed' : 'open', percent, label: 'Tight', confidence: 'low', why: [] } }) as SpotView;
  const headline = (views: SpotView[]) => {
    const s = groupByBuilding(views).get('b') as BuildingSummary;
    return { id: headlineSpot(s).spot.id, sameFigure: headlineSpot(s).estimate === s.best };
  };

  test('the floor the building’s figure comes from, not the entrance floor', () => {
    const floors = [at(view('ground', 'library-floor', 'Ground', 0), 24), at(view('f4', 'library-floor', '4th', 4), 98), at(view('f2', 'library-floor', '2nd', 2), 18)];
    expect(headline(floors)).toEqual({ id: 'f4', sameFigure: true });
  });
  test('a closed building still has one', () => {
    expect(headline([at(view('ground', 'library-floor', 'Ground', 0), null), at(view('f2', 'library-floor', '2nd', 2), null)])).toEqual({ id: 'ground', sameFigure: true });
  });
});

test('midnight is said of the day it ends', () => {
  const now = new Date('2026-12-17T20:00:00Z'); // 3 PM in Toronto
  expect(whenWords('2026-12-18T05:00:00Z', now)).toBe('midnight');
  expect(whenWords('2026-12-19T05:00:00Z', now)).toBe('tomorrow midnight');
  expect(hoursLine({ status: 'closed', opensAt: '2026-12-18T05:00:00Z' }, now)).toBe('Closed, opens midnight');
  expect(whenWords('2026-12-18T05:30:00Z', now)).toBe('tomorrow 12:30 AM');
});

describe('hoursLine', () => {
  const now = new Date('2026-12-17T15:00:00Z'); // Thu 10 AM in Toronto
  test('open with closing time the same day', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T02:00:00Z' }, now)).toBe('Open until 9 PM'));
  test('a place that never closes says so, whatever time is looked at', () => expect(hoursLine({ status: 'open' }, now)).toBe('Open 24 hours'));
  test('a midnight close', () => expect(hoursLine({ status: 'open', closesAt: '2026-12-18T05:00:00Z' }, now)).toBe('Open until midnight'));
  test('overnight close before 6 AM reads naturally', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T06:00:00Z' }, now)).toBe('Open until 1 AM'));
  test('a close the next day after 6 AM names the day', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T14:00:00Z' }, now)).toBe('Open until tomorrow 9 AM'));
  test('a close two days out names the date even before 6 AM', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-19T06:00:00Z' }, now)).toBe('Open until Sat, Dec 19, 1 AM'));
  test('closed, opening later the same day', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-17T22:00:00Z' }, now)).toBe('Closed, opens 5 PM'));
  test('closed, opening the next day', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-18T12:30:00Z' }, now)).toBe('Closed, opens tomorrow 7:30 AM'));
  test('closed, opening three days ahead', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-21T12:30:00Z' }, now)).toBe('Closed, opens Mon, Dec 21, 7:30 AM'));
  test('uses the Toronto date of the viewed time (late evening)', () => {
    const lateEvening = new Date('2026-12-18T03:30:00Z'); // 10:30 PM Thu in Toronto
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-18T12:30:00Z' }, lateEvening)).toBe('Closed, opens tomorrow 7:30 AM');
  });
  test('across the March DST change', () => {
    const sat = new Date('2027-03-13T20:00:00Z'); // Sat 3 PM EST
    expect(hoursLine({ status: 'closed', opensAt: '2027-03-14T12:00:00Z' }, sat)).toBe('Closed, opens tomorrow 8 AM');
    expect(hoursLine({ status: 'closed', opensAt: '2027-03-15T12:00:00Z' }, sat)).toBe('Closed, opens Mon, Mar 15, 8 AM');
  });
  test('closed with no known opening', () => expect(hoursLine({ status: 'closed' }, now)).toBe('Closed'));
  test('closed by hours that are a guess', () => {
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-17T22:00:00Z', confidence: 'low' }, now)).toBe('Probably closed, opens 5 PM');
    expect(hoursLine({ status: 'closed', confidence: 'low' }, now)).toBe('Probably closed');
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T02:00:00Z', confidence: 'low' }, now)).toBe('Open until 9 PM');
  });
  test('unknown hours', () => expect(hoursLine({ status: 'unknown-hours' }, now)).toBe('Hours unknown'));
});

describe('roomsDate', () => {
  const now = new Date('2026-12-18T03:00:00Z'); // 10 PM Dec 17 in Toronto
  test('today in Toronto without a picked time', () => expect(roomsDate(null, now)).toBe('2026-12-17'));
  test('zoneless picked time is a Toronto date', () => expect(roomsDate('2026-12-20T23:30', now)).toBe('2026-12-20'));
  test('instant picked time converts to Toronto', () => expect(roomsDate('2026-12-21T03:00:00Z', now)).toBe('2026-12-20'));
});
