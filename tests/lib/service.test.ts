import { describe, expect, test, vi } from 'vitest';
import {
  getRecommendations,
  getRooms,
  getSpotDetail,
  getSpotsView,
  type Deps,
} from '@/lib/service';
import { fromTorontoLocal } from '@/lib/time';
import { phaseAt } from '@/lib/phase';
import { bookedRatio, type GridResult, type GridSlot } from '@/lib/libcal/grid';
import type { HoursMap } from '@/lib/libcal/hours';
import type { Building, DayHours, LibcalRoom, Spot } from '@/lib/types';

vi.mock('@/lib/phase', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/phase')>();
  return { ...real, phaseAt: vi.fn(real.phaseAt) };
});

vi.mock('@/lib/libcal/grid', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/libcal/grid')>();
  return { ...real, bookedRatio: vi.fn(real.bookedRatio) };
});

const now = new Date('2026-12-16T15:30:00Z'); // Wed 10:30 Toronto

const LID = 1349;
const buildings: Building[] = [
  { id: 'lib', name: 'Lib', coords: { lat: 43.0, lng: -81.0 }, hours: { source: 'libcal', lid: 1 }, isLibrary: true, spacesLid: LID },
  { id: 'hall', name: 'Hall', coords: { lat: 43.001, lng: -81.0 }, hours: { source: 'libcal', lid: 2 }, isLibrary: false },
  { id: 'far', name: 'Far', coords: { lat: 43.02, lng: -81.0 }, hours: { source: 'libcal', lid: 2 }, isLibrary: false },
];

function spot(id: string, buildingId: string, over: Partial<Spot> = {}): Spot {
  return {
    id,
    name: id,
    buildingId,
    floor: '1',
    kind: 'library-floor',
    seats: 300,
    seatsSource: 'estimated',
    noise: 'quiet',
    amenities: [],
    profile: 'big-library',
    confidence: 'medium',
    ...over,
  };
}

const spots: Spot[] = [
  // As full as a place gets: Very unlikely.
  spot('lib-tight', 'lib', { seats: 100, pull: 9 }),
  // As empty as a place gets: Lots of space.
  spot('lib-lots', 'lib', { seats: 1000, pull: -9 }),
  spot('room-1', 'lib', { kind: 'bookable-room', seats: 6, libcal: { lid: LID, eid: 1 }, groupMax: 6, noise: 'social' }),
  spot('hall-lots', 'hall', { kind: 'informal', seats: 1000, pull: -9, profile: 'faculty-lounge' }),
  spot('far-lots', 'far', { kind: 'informal', seats: 1000, pull: -9, profile: 'faculty-lounge' }),
];

const rooms: LibcalRoom[] = [
  { eid: 1, lid: LID, name: 'Room 1', capacity: 6, grouping: 'g' },
  { eid: 2, lid: LID, name: 'Room 2', capacity: 6, grouping: 'g' },
  { eid: 3, lid: 1348, name: 'Other lid', capacity: 6, grouping: 'g' },
];

const allDay: DayHours = [{ from: '00:00', to: '24:00' }];
const daytime: DayHours = [{ from: '08:00', to: '23:00' }];

function hoursMap(h: DayHours): HoursMap {
  const days = new Map<string, DayHours>();
  for (let d = 10; d <= 28; d++) days.set(`2026-12-${d}`, h);
  return new Map([[1, days], [2, days]]);
}

function slotsFor(dateISO: string, booked: (eid: number) => boolean): GridSlot[] {
  const out: GridSlot[] = [];
  for (const eid of [1, 2]) {
    for (let m = 8 * 60; m < 20 * 60; m += 30) {
      const t = (x: number) => `${dateISO} ${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}:00`;
      out.push({ start: t(m), end: t(m + 30), itemId: eid, booked: booked(eid) });
    }
  }
  return out;
}

function deps(over: Partial<Deps> & { grid?: GridResult; hours?: HoursMap | null } = {}): Deps & { fetchGrid: ReturnType<typeof vi.fn> } {
  const grid: GridResult = over.grid ?? { ok: true, slots: slotsFor('2026-12-16', eid => eid === 2) };
  const fetchGrid = vi.fn(async () => grid);
  return {
    fetchGrid,
    fetchHours: async () => (over.hours === undefined ? hoursMap(allDay) : over.hours),
    now: () => now,
    spots,
    buildings,
    rooms,
    ...over,
    ...({ fetchGrid } as object),
  } as Deps & { fetchGrid: ReturnType<typeof vi.fn> };
}

const byId = <T extends { spot: { id: string } }>(views: T[], id: string): T => {
  const v = views.find(x => x.spot.id === id);
  if (!v) throw new Error(`missing view ${id}`);
  return v;
};

describe('getSpotsView', () => {
  test('LibCal grid failure: every view still has an estimate, rooms.liveAvailable false, no throw', async () => {
    const d = deps({ grid: { ok: false, reason: 'HTTP 503' } });
    const views = await getSpotsView(now, d);
    expect(views).toHaveLength(spots.length);
    for (const v of views) expect(v.estimate.label).toBeDefined();
    expect(byId(views, 'lib-lots').rooms).toEqual({ free: 0, total: 2, liveAvailable: false });
    expect(byId(views, 'lib-lots').estimate.percent).not.toBeNull();
    expect(byId(views, 'room-1').estimate.label).toBe('Unknown');
    expect(byId(views, 'hall-lots').rooms).toBeUndefined();
  });

  test('fetchGrid rejecting is also fail-soft', async () => {
    const d = deps();
    d.fetchGrid.mockRejectedValue(new Error('boom'));
    const views = await getSpotsView(now, d);
    expect(byId(views, 'lib-lots').rooms?.liveAvailable).toBe(false);
  });

  test('empty slots on a holiday: rooms.free 0, liveAvailable true', async () => {
    const views = await getSpotsView(now, deps({ grid: { ok: true, slots: [] } }));
    expect(byId(views, 'lib-lots').rooms).toEqual({ free: 0, total: 2, liveAvailable: true });
    expect(byId(views, 'room-1').estimate.label).toBe('Very unlikely');
  });

  test('live grid: counts free rooms and marks the free room spot', async () => {
    const views = await getSpotsView(now, deps());
    expect(byId(views, 'lib-lots').rooms).toEqual({ free: 1, total: 2, liveAvailable: true });
    expect(byId(views, 'room-1').estimate.label).toBe('Lots of space');
    expect(byId(views, 'room-1').spot.coords).toEqual(buildings[0].coords);
  });

  test('live booking pressure lowers library-floor chances', async () => {
    const mid = [spot('mid', 'lib', { seats: 300 })];
    const quiet = await getSpotsView(now, deps({ spots: mid, grid: { ok: true, slots: slotsFor('2026-12-16', () => false) } }));
    const packed = await getSpotsView(now, deps({ spots: mid, grid: { ok: true, slots: slotsFor('2026-12-16', () => true) } }));
    expect(packed[0].estimate.percent as number).toBeLessThan(quiet[0].estimate.percent as number);
  });

  test('hours feed null: unknown-hours, not Closed', async () => {
    const views = await getSpotsView(now, deps({ hours: null }));
    for (const v of views.filter(x => x.spot.kind !== 'bookable-room')) {
      expect(v.estimate.status).toBe('unknown-hours');
      expect(v.estimate.label).not.toBe('Closed');
    }
    expect(byId(views, 'room-1').estimate.status).toBe('unknown-hours');
  });

  test('3am: every library-floor estimate is Closed with opensAt; recommendations are []', async () => {
    const at = new Date('2026-12-16T08:00:00Z'); // 03:00 Toronto
    const d = deps({ hours: hoursMap(daytime) });
    const views = await getSpotsView(at, d);
    for (const v of views) {
      expect(v.estimate.label).toBe('Closed');
      expect(v.estimate.opensAt).toBe('2026-12-16T13:00:00.000Z');
    }
    expect(await getRecommendations({}, at, d)).toEqual([]);
  });

  test('at 15 days ahead: fetchGrid not called, rooms not live', async () => {
    const at = new Date('2026-12-31T15:30:00Z');
    const d = deps();
    const views = await getSpotsView(at, d);
    expect(d.fetchGrid).not.toHaveBeenCalled();
    expect(byId(views, 'lib-lots').rooms).toEqual({ free: 0, total: 2, liveAvailable: false });
  });

  test('a day that is not open for booking yet has no live rooms, rather than all of them booked', async () => {
    const at = new Date('2026-12-29T15:30:00Z');
    const d = deps({ grid: { ok: true, slots: [] } });
    const views = await getSpotsView(at, d);
    expect(d.fetchGrid).toHaveBeenCalledWith(LID, '2026-12-29');
    expect(byId(views, 'lib-lots').rooms).toEqual({ free: 0, total: 2, liveAvailable: false });
    expect(byId(views, 'room-1').estimate).toMatchObject({ percent: null, label: 'Unknown' });
    expect((await getRooms(LID, '2026-12-29', d)).rooms.map(r => r.unlisted)).toEqual([true, true]);
  });

  test('past times use the model only; a defaulted at a few ms old still counts as now', async () => {
    const d = deps();
    await getSpotsView(new Date(now.getTime() - 2 * 3600_000), d);
    expect(d.fetchGrid).not.toHaveBeenCalled();
    await getSpotsView(new Date(now.getTime() - 5), d);
    expect(d.fetchGrid).toHaveBeenCalledTimes(1);
  });

  test('fetches one grid per spaces building, for the requested Toronto date', async () => {
    const d = deps();
    await getSpotsView(new Date('2026-12-18T15:30:00Z'), d);
    expect(d.fetchGrid).toHaveBeenCalledTimes(1);
    expect(d.fetchGrid).toHaveBeenCalledWith(LID, '2026-12-18');
  });

  test('a packed floor gets alternatives (other buildings only); one with lots of space does not', async () => {
    const views = await getSpotsView(now, deps());
    const tight = byId(views, 'lib-tight');
    expect(tight.estimate.label).toBe('Very unlikely');
    expect(tight.alternatives?.length).toBeGreaterThan(0);
    const ids = tight.alternatives?.map(a => a.spotId) ?? [];
    expect(ids).not.toContain('lib-tight');
    expect(ids).not.toContain('lib-lots');
    expect(ids).toContain('hall-lots');
    expect(byId(views, 'lib-lots').estimate.label).toBe('Lots of space');
    expect(byId(views, 'lib-lots').alternatives).toBeUndefined();
  });
});

describe('getSpotDetail', () => {
  test('returns forecast and roomStatuses for a library floor; unknown id is null', async () => {
    const d = deps();
    const detail = await getSpotDetail('lib-lots', now, d);
    expect(detail).not.toBeNull();
    expect(detail?.forecast.length).toBeGreaterThan(0);
    expect(detail?.forecast[0].at).toBe(now.toISOString());
    expect(detail?.roomStatuses?.map(r => r.eid)).toEqual([1, 2]);
    expect(await getSpotDetail('nope', now, d)).toBeNull();
  });

  test('bookable room gets only its own room; informal spot gets none', async () => {
    const d = deps();
    expect((await getSpotDetail('room-1', now, d))?.roomStatuses?.map(r => r.eid)).toEqual([1]);
    expect((await getSpotDetail('hall-lots', now, d))?.roomStatuses).toBeUndefined();
  });

  test('bookable room forecast agrees with its estimate and follows free blocks', async () => {
    // Room 1 free from 10:00 to 11:00 Toronto only.
    const slots = slotsFor('2026-12-16', () => true).map(sl =>
      sl.itemId === 1 && (sl.start.endsWith('10:00:00') || sl.start.endsWith('10:30:00')) ? { ...sl, booked: false } : sl,
    );
    const detail = await getSpotDetail('room-1', now, deps({ grid: { ok: true, slots } }));
    expect(detail?.forecast[0]).toMatchObject({ at: now.toISOString(), percent: detail?.estimate.percent, label: detail?.estimate.label });
    expect(detail?.forecast[0]).toMatchObject({ percent: 100, label: 'Lots of space' });
    const at = (iso: string) => detail?.forecast.find(p => p.at === iso);
    expect(at('2026-12-16T16:00:00.000Z')).toMatchObject({ percent: 0, label: 'Very unlikely' }); // 11:00 Toronto
    expect(at('2026-12-16T15:00:00.000Z')).toBeUndefined(); // before `at`
  });

  test('bookable room forecast is Unknown without room data', async () => {
    const detail = await getSpotDetail('room-1', now, deps({ grid: { ok: false, reason: 'x' } }));
    expect(detail?.forecast[0]).toMatchObject({ percent: null, label: 'Unknown' });
  });

  test('grid failure: still a detail with a forecast, no roomStatuses', async () => {
    const detail = await getSpotDetail('lib-lots', now, deps({ grid: { ok: false, reason: 'x' } }));
    expect(detail?.forecast.length).toBeGreaterThan(0);
    expect(detail?.roomStatuses).toBeUndefined();
  });
});

describe('the term and the room calendar', () => {
  const real = (at: string, over: Partial<Deps> = {}) => ({ ...deps({ hours: null, ...over }), now: () => fromTorontoLocal(at), spots: undefined, buildings: undefined, rooms: undefined });
  const view = async (id: string, at: string) => byId(await getSpotsView(fromTorontoLocal(at), real(at)), id).estimate;

  test('the week of the term counts: the first is quieter than the fifth', async () => {
    const [first, fifth] = [await view('weldon-4', '2027-01-06 15:00'), await view('weldon-4', '2027-02-03 15:00')];
    expect(first.taken).toBeLessThan(fifth.taken! - 0.1);
  });

  test('a lecture hall with a class is open, and full', async () => {
    expect(await view('ssc-lecture-halls', '2027-01-21 15:00')).toMatchObject({ status: 'open', percent: 5 });
    expect((await view('ssc-lecture-halls', '2027-01-21 18:00')).percent).toBeGreaterThan(50);
  });

  test('an atrium closes for an event, and opens after it if its building still is', async () => {
    const at = (t: string) => fromTorontoLocal(t).toISOString();
    expect(await view('igab-atrium', '2027-01-21 15:00')).toMatchObject({ status: 'closed', confidence: 'high', why: ['Booked for an event'], opensAt: at('2027-01-21 17:30') });
    expect(await view('igab-atrium', '2027-01-21 13:30')).toMatchObject({ status: 'open', closesAt: at('2027-01-21 14:00') });
    expect(await view('igab-atrium', '2027-01-21 18:00')).toMatchObject({ status: 'open', closesAt: at('2027-01-21 22:00') });
    // An event from 8 to 6 on a Saturday, in a building that is open from 9 to 5 and not on Sundays.
    expect(await view('thames-atrium', '2027-01-23 10:00')).toMatchObject({ status: 'closed', opensAt: at('2027-01-25 07:30') });
  });

  test('its day goes on after the event', async () => {
    const at = '2027-01-21 12:00';
    const detail = await getSpotDetail('igab-atrium', fromTorontoLocal(at), real(at));
    const percents = detail!.forecast.map(p => p.percent);
    expect(percents).toHaveLength(20); // to 10 PM
    expect(percents.slice(4, 11).every(p => p === null)).toBe(true);
    expect([...percents.slice(0, 4), ...percents.slice(11)].every(p => p !== null)).toBe(true);
  });

  test('nobody is sent to a place that is about to close, or to a hall about to have a class', async () => {
    const sentTo = async (at: string) => (await getRecommendations({ fromSpotId: 'taylor-main', limit: 20 }, fromTorontoLocal(at), real(at)))!.map(r => r.spotId);
    expect(await sentTo('2027-01-21 13:00')).toContain('igab-atrium');
    expect(await sentTo('2027-01-21 13:45')).not.toContain('igab-atrium');
    const instead = async (at: string) => (await getRecommendations({ fromSpotId: 'taylor-main', awayFrom: 'taylor', limit: 20 }, fromTorontoLocal(at), real(at)))!.map(r => r.spotId);
    expect(await instead('2027-01-20 12:25')).not.toContain('pab-lecture-halls');
  });
});

describe('getRooms', () => {
  test('summarises at now for today', async () => {
    const d = deps();
    const r = await getRooms(LID, '2026-12-16', d);
    expect(r.liveAvailable).toBe(true);
    expect(r.rooms.map(x => [x.eid, x.freeNow])).toEqual([[1, true], [2, false]]);
  });

  test('summarises from the start of a later date', async () => {
    const d = deps({ grid: { ok: true, slots: slotsFor('2026-12-18', () => false) } });
    const r = await getRooms(LID, '2026-12-18', d);
    // Summarised from midnight (not from now), so the 08:00 slots are upcoming rather than current.
    expect(r.rooms.every(x => !x.freeNow && x.nextFreeAt === '2026-12-18T13:00:00.000Z')).toBe(true);
    expect(r.rooms[0].freeBlocks[0].start).toBe('2026-12-18T13:00:00.000Z');
  });

  test('grid failure: liveAvailable false', async () => {
    expect(await getRooms(LID, '2026-12-16', deps({ grid: { ok: false, reason: 'x' } }))).toEqual({ liveAvailable: false, rooms: [] });
  });
});

describe('getRecommendations', () => {
  test('unknown fromSpotId is null', async () => {
    expect(await getRecommendations({ fromSpotId: 'nope' }, now, deps())).toBeNull();
  });

  test('an unknown fromSpotId fetches nothing', async () => {
    const fetchHours = vi.fn(async () => null);
    const d = deps({ fetchHours });
    expect(await getRecommendations({ fromSpotId: 'nope' }, now, d)).toBeNull();
    expect(await getSpotDetail('nope', now, d)).toBeNull();
    expect(d.fetchGrid).not.toHaveBeenCalled();
    expect(fetchHours).not.toHaveBeenCalled();
  });

  test('ranks by walk from a spot and respects noLibraries', async () => {
    const r = await getRecommendations({ fromSpotId: 'lib-tight', noLibraries: true }, now, deps());
    expect(r?.map(x => x.spotId)).toEqual(['hall-lots', 'far-lots']);
    expect(r?.[0].walkMinutes).not.toBeNull();
  });

  test('free bookable room is recommended for a group', async () => {
    const r = await getRecommendations({ group: 4 }, now, deps());
    expect(r?.map(x => x.spotId)).toContain('room-1');
  });
});

describe('closed libraries and approximate hours', () => {
  const closedAllDay = (): HoursMap => {
    const days = new Map<string, DayHours>();
    for (let d = 10; d <= 28; d++) days.set(`2026-12-${d}`, null);
    return new Map([[1, days], [2, hoursMap(allDay).get(2) as Map<string, DayHours>]]);
  };

  test('a library closed all day is Closed (not unknown-hours) at daytime and is not recommended at 03:00', async () => {
    const d = deps({ hours: closedAllDay() });
    const views = await getSpotsView(now, d);
    for (const id of ['lib-tight', 'lib-lots']) {
      expect(byId(views, id).estimate.status).toBe('closed');
      expect(byId(views, id).estimate.label).toBe('Closed');
    }
    const night = new Date('2026-12-16T08:00:00Z'); // 03:00 Toronto
    const lib = [spot('lib-lots', 'lib', { seats: 1000, pull: -9 })];
    expect(await getRecommendations({}, night, deps({ hours: closedAllDay(), spots: lib }))).toEqual([]);
  });

  test('a closed bookable room is Closed with its reason even when its room is free', async () => {
    const closedRoom = [spot('room-1', 'lib', { kind: 'bookable-room', seats: 6, libcal: { lid: LID, eid: 1 }, closed: { reason: 'Renovation' } })];
    const d = deps({ spots: closedRoom });
    const views = await getSpotsView(now, d);
    expect(views[0].estimate).toMatchObject({ status: 'closed', label: 'Closed', why: ['Renovation'] });
    const detail = await getSpotDetail('room-1', now, d);
    expect(detail?.forecast.every(p => p.label === 'Closed')).toBe(true);
    // Expired closure no longer applies.
    const expired = [spot('room-1', 'lib', { kind: 'bookable-room', seats: 6, libcal: { lid: LID, eid: 1 }, closed: { reason: 'Renovation', until: '2026-12-15' } })];
    expect((await getSpotsView(now, deps({ spots: expired })))[0].estimate.label).toBe('Lots of space');
  });

  test('approximate static hours: hoursConfidence low and an "Hours are approximate" why; libcal hours are high', async () => {
    const withStatic: Building[] = [
      ...buildings,
      { id: 'dept', name: 'Dept', coords: { lat: 43.001, lng: -81.001 }, hours: { source: 'static', scheduleId: 'default-academic' }, isLibrary: false },
    ];
    const sp = [
      spot('dept-lounge', 'dept', { kind: 'informal', seats: 1000, pull: -9, profile: 'faculty-lounge' }),
      spot('hall-lots', 'hall', { kind: 'informal', seats: 1000, pull: -9, profile: 'faculty-lounge' }),
    ];
    const views = await getSpotsView(now, deps({ buildings: withStatic, spots: sp })); // Wed 10:30
    const dept = byId(views, 'dept-lounge');
    expect(dept.estimate.status).toBe('open');
    expect(dept.hoursConfidence).toBe('low');
    expect(dept.estimate.why).toContain('Hours are approximate');
    expect(dept.estimate.confidence).toBe('low'); // medium lowered one step
    expect(byId(views, 'hall-lots').hoursConfidence).toBe('high');
    expect(byId(views, 'hall-lots').estimate.why).not.toContain('Hours are approximate');
    // Approximate hours also carry through the forecast.
    const detail = await getSpotDetail('dept-lounge', now, deps({ buildings: withStatic, spots: sp }));
    expect(detail?.hoursConfidence).toBe('low');
  });

  test("a spot's own hours go before its building's", async () => {
    const own = [spot('hall-lots', 'hall', { kind: 'informal' }), spot('hall-room', 'hall', { kind: 'informal', hours: { source: 'static', scheduleId: 'ssc-reading-room' } })];
    const evening = await getSpotsView(new Date('2026-12-17T00:30:00Z'), deps({ spots: own })); // Wed 7:30 PM
    expect(byId(evening, 'hall-room').estimate).toMatchObject({ status: 'closed', opensAt: '2026-12-17T12:00:00.000Z' });
    expect(byId(evening, 'hall-lots').estimate.status).toBe('open');
  });

  test('closed by approximate hours (winter break): Closed with low confidence', async () => {
    const withStatic: Building[] = [
      { id: 'dept', name: 'Dept', coords: { lat: 43.001, lng: -81.001 }, hours: { source: 'static', scheduleId: 'default-academic' }, isLibrary: false },
    ];
    const sp = [spot('dept-lounge', 'dept', { kind: 'informal' })];
    const xmas = new Date('2026-12-24T15:00:00Z');
    const v = (await getSpotsView(xmas, deps({ buildings: withStatic, spots: sp })))[0];
    expect(v.estimate).toMatchObject({ status: 'closed', confidence: 'low' });
    expect(v.estimate.why).toContain('Hours are approximate');
    expect(v.hoursConfidence).toBe('low');
  });

  test('unknown hours lookup gives hoursConfidence low', async () => {
    const views = await getSpotsView(now, deps({ hours: null }));
    expect(byId(views, 'hall-lots').hoursConfidence).toBe('low');
  });
});

describe('per-request work', () => {
  test('the phase is looked up once per date, however many spots and forecast points', async () => {
    vi.mocked(phaseAt).mockClear();
    await getSpotsView(now, deps());
    expect(phaseAt).toHaveBeenCalledTimes(1);

    vi.mocked(phaseAt).mockClear();
    const detail = await getSpotDetail('lib-lots', now, deps());
    expect(detail?.forecast.length).toBeGreaterThan(20);
    const dates = vi.mocked(phaseAt).mock.calls.map(c => c[0]);
    expect(new Set(dates).size).toBe(dates.length);
  });

  test('booking pressure is worked out once per library and instant, not once per floor', async () => {
    const floors = [spot('a', 'lib'), spot('b', 'lib'), spot('c', 'lib')];
    vi.mocked(bookedRatio).mockClear();
    const views = await getSpotsView(now, deps({ spots: floors }));
    expect(bookedRatio).toHaveBeenCalledTimes(1);
    expect(new Set(views.map(v => v.estimate.percent)).size).toBe(1);

    vi.mocked(bookedRatio).mockClear();
    await getSpotDetail('b', now, deps({ spots: floors }));
    const instants = vi.mocked(bookedRatio).mock.calls.map(c => c[1].getTime());
    expect(instants.length).toBeGreaterThan(20);
    expect(new Set(instants).size).toBe(instants.length);
  });
});
