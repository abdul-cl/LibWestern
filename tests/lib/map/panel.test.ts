import { describe, expect, test } from 'vitest';
import { bestPoint, formatTime, hoursLine, mainSpot, panelOpenState, roomsDate, sparklinePath } from '@/lib/map/panel';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';

describe('panelOpenState', () => {
  test('hover with an id opens that building', () => {
    expect(panelOpenState(null, { type: 'hover', id: 'weldon' })).toBe('weldon');
    expect(panelOpenState('weldon', { type: 'hover', id: 'taylor' })).toBe('taylor');
  });
  test('hover with null keeps the open building (sticky)', () => {
    expect(panelOpenState('weldon', { type: 'hover', id: null })).toBe('weldon');
    expect(panelOpenState('weldon', { type: 'hover' })).toBe('weldon');
    expect(panelOpenState(null, { type: 'hover', id: null })).toBeNull();
  });
  test('select opens the id, or closes on null', () => {
    expect(panelOpenState(null, { type: 'select', id: 'ucc' })).toBe('ucc');
    expect(panelOpenState('ucc', { type: 'select', id: null })).toBeNull();
  });
  test('close and empty close', () => {
    expect(panelOpenState('ucc', { type: 'close' })).toBeNull();
    expect(panelOpenState('ucc', { type: 'empty' })).toBeNull();
  });
});

describe('formatTime', () => {
  test('Toronto time, plain spaces', () => {
    const s = formatTime('2026-12-17T20:00:00Z');
    expect(s).toBe('3:00 PM');
    expect(s).not.toMatch(/[\u202f\u00a0]/);
  });
  test('summer offset', () => expect(formatTime('2026-07-01T16:30:00Z')).toBe('12:30 PM'));
});

describe('sparklinePath', () => {
  test('empty input gives an empty path', () => expect(sparklinePath([], 100, 20)).toBe(''));
  test('a null point breaks the line', () => {
    const d = sparklinePath([{ percent: 0 }, { percent: 100 }, { percent: null }, { percent: 50 }, { percent: 50 }], 80, 20);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d).toBe('M0.0 20.0L20.0 0.0M60.0 10.0L80.0 10.0');
  });
  test('a single point is still drawn', () => {
    expect(sparklinePath([{ percent: 50 }], 80, 20)).toMatch(/^M0\.0 10\.0/);
  });
});

describe('bestPoint', () => {
  test('picks the highest non-null percent', () => {
    expect(bestPoint([{ percent: 10 }, { percent: null }, { percent: 80 }, { percent: 60 }])).toEqual({ index: 2, percent: 80 });
  });
  test('first wins a tie', () => expect(bestPoint([{ percent: 5 }, { percent: 5 }])).toEqual({ index: 0, percent: 5 }));
  test('null when nothing', () => {
    expect(bestPoint([])).toBeNull();
    expect(bestPoint([{ percent: null }])).toBeNull();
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

describe('hoursLine', () => {
  const now = new Date('2026-12-17T15:00:00Z'); // Thu 10:00 AM in Toronto
  test('open with closing time the same day', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T02:00:00Z' }, now)).toBe('Open until 9:00 PM'));
  test('open with no closing time', () => expect(hoursLine({ status: 'open' }, now)).toBe('Open now'));
  test('overnight close before 6 AM reads naturally', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T06:00:00Z' }, now)).toBe('Open until 1:00 AM'));
  test('a close the next day after 6 AM names the day', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-18T14:00:00Z' }, now)).toBe('Open until tomorrow 9:00 AM'));
  test('a close two days out names the date even before 6 AM', () =>
    expect(hoursLine({ status: 'open', closesAt: '2026-12-19T06:00:00Z' }, now)).toBe('Open until Sat, Dec 19, 1:00 AM'));
  test('closed, opening later the same day', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-17T22:00:00Z' }, now)).toBe('Closed · opens 5:00 PM'));
  test('closed, opening the next day', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-18T12:30:00Z' }, now)).toBe('Closed · opens tomorrow 7:30 AM'));
  test('closed, opening three days ahead', () =>
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-21T12:30:00Z' }, now)).toBe('Closed · opens Mon, Dec 21, 7:30 AM'));
  test('uses the Toronto date of the viewed time (late evening)', () => {
    const lateEvening = new Date('2026-12-18T03:30:00Z'); // 10:30 PM Thu in Toronto
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-18T12:30:00Z' }, lateEvening)).toBe('Closed · opens tomorrow 7:30 AM');
  });
  test('across the March DST change', () => {
    const sat = new Date('2027-03-13T20:00:00Z'); // Sat 3:00 PM EST
    expect(hoursLine({ status: 'closed', opensAt: '2027-03-14T12:00:00Z' }, sat)).toBe('Closed · opens tomorrow 8:00 AM');
    expect(hoursLine({ status: 'closed', opensAt: '2027-03-15T12:00:00Z' }, sat)).toBe('Closed · opens Mon, Mar 15, 8:00 AM');
  });
  test('closed with no known opening', () => expect(hoursLine({ status: 'closed' }, now)).toBe('Closed'));
  test('unknown hours', () => expect(hoursLine({ status: 'unknown-hours' }, now)).toBe('Hours unknown'));
});

describe('roomsDate', () => {
  const now = new Date('2026-12-18T03:00:00Z'); // 10 PM Dec 17 in Toronto
  test('today in Toronto without a picked time', () => expect(roomsDate(null, now)).toBe('2026-12-17'));
  test('zoneless picked time is a Toronto date', () => expect(roomsDate('2026-12-20T23:30', now)).toBe('2026-12-20'));
  test('instant picked time converts to Toronto', () => expect(roomsDate('2026-12-21T03:00:00Z', now)).toBe('2026-12-20'));
});
