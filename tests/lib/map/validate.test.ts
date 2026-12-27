import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { isCampusData, parseCampus, parseForecast, parseRecommendations, parseRooms, parseSpotsBody } from '@/lib/map/validate';

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

const view = {
  spot: { id: 's', name: 'S', buildingId: 'b', floor: '1st', kind: 'library-floor', seats: 10, noise: 'quiet', amenities: [] },
  building: { id: 'b', name: 'B' },
  estimate: { status: 'open', percent: 50, label: 'Filling up', confidence: 'low', why: [] },
  hoursConfidence: 'high',
};

describe('parseSpotsBody', () => {
  test('valid', () => {
    expect(parseSpotsBody({ spots: [view] })).toEqual([view]);
    expect(parseSpotsBody({ spots: [] })).toEqual([]);
    const counted = { ...view, estimate: { ...view.estimate, taken: 0.4 } };
    expect(parseSpotsBody({ spots: [counted] })).toEqual([counted]);
    expect(console.warn).not.toHaveBeenCalled();
  });
  test('who a spot is for is passed on when it makes sense, and otherwise the spot is skipped: it may not be for everyone', () => {
    const kept = (access: unknown) => ({ ...view, spot: { ...view.spot, onlyFor: 'Law students', access } });
    const good = [kept({ programs: ['law'] }), kept({ level: 'graduate' })];
    expect(parseSpotsBody({ spots: good })).toEqual(good);
    for (const bad of [{ programs: 'law' }, { level: 'dean' }, 'law']) expect(parseSpotsBody({ spots: [kept(bad), view] })).toEqual([view]);
  });
  test('where its rooms are booked is an address or nothing', () => {
    const booked = (bookAt: unknown) => ({ ...view, spot: { ...view.spot, bookAt } });
    expect(parseSpotsBody({ spots: [booked('https://x.test/')] })).toEqual([booked('https://x.test/')]);
    expect(parseSpotsBody({ spots: [booked(7), view] })).toEqual([view]);
  });
  test('a wrong envelope is null', () => {
    for (const body of [null, 'x', {}, { spots: {} }]) expect(parseSpotsBody(body)).toBeNull();
  });
  test('malformed entries are skipped with a warning', () => {
    const bad = [
      null,
      { ...view, spot: { ...view.spot, id: 1 } },
      { ...view, building: undefined },
      { ...view, estimate: { ...view.estimate, label: 'Busy' } },
      { ...view, estimate: { ...view.estimate, percent: '50' } },
      { ...view, estimate: { ...view.estimate, closesAt: 'soon' } },
      { ...view, estimate: { ...view.estimate, taken: 'most' } },
    ];
    expect(parseSpotsBody({ spots: [...bad, view] })).toEqual([view]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
  test('nothing usable is a failed response, not an empty campus', () => expect(parseSpotsBody({ spots: [{}] })).toBeNull());
  test('a bad optional part is dropped, not the spot', () => {
    expect(parseSpotsBody({ spots: [{ ...view, rooms: { free: 'x' }, alternatives: [null] }] })).toEqual([{ ...view, alternatives: [] }]);
  });
});

const campus = {
  bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
  buildings: [{ osmId: 'way/1', ring: [[0, 0], [1, 0], [1, 1]], height: 3, levels: 1, campus: true }],
  roads: [{ kind: 'path', width: 1, line: [[0, 0], [1, 1]] }],
  areas: [{ kind: 'grass', ring: [[0, 0], [1, 0], [1, 1]] }],
};

describe('campus data', () => {
  test('the shipped file passes with nothing skipped', () => {
    const file = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as Record<string, unknown[]>;
    const got = parseCampus(file);
    expect(got?.buildings).toHaveLength(file.buildings.length);
    expect(got?.roads).toHaveLength(file.roads.length);
    expect(got?.areas).toHaveLength(file.areas.length);
    expect(console.warn).not.toHaveBeenCalled();
  });
  test('bounds must be an object of ordered numbers', () => {
    expect(isCampusData(campus)).toBe(true);
    for (const bounds of [undefined, null, [], {}, { ...campus.bounds, maxX: '10' }, { ...campus.bounds, maxZ: -1 }])
      expect(isCampusData({ ...campus, bounds })).toBe(false);
  });
  test('a wrong envelope is rejected', () => {
    for (const body of [null, { ...campus, buildings: {} }, { ...campus, roads: undefined }]) expect(parseCampus(body)).toBeNull();
  });
  test('malformed entries are skipped', () => {
    const got = parseCampus({
      ...campus,
      buildings: [...campus.buildings, { ...campus.buildings[0], ring: [[0, 0]] }, null],
      roads: [...campus.roads, { kind: 'rail', width: 1, line: [] }],
      areas: [...campus.areas, { kind: 'grass', ring: 'x' }],
    });
    expect(got).toEqual(campus);
    expect(console.warn).toHaveBeenCalledTimes(3);
  });
  test('no usable building is a failure', () => expect(parseCampus({ ...campus, buildings: [{}] })).toBeNull());
});

describe('section responses', () => {
  const point = { at: '2026-12-22T10:00:00Z', percent: null, label: 'Closed' };
  const room = { eid: 1, lid: 2, name: 'R', capacity: 4, freeNow: true, freeUntil: null, nextFreeAt: null, freeBlocks: [], bookUrl: 'https://x.test' };
  const rec = { spotId: 's', name: 'S', buildingId: 'b', score: 1, walkMinutes: null, reasons: ['quiet'] };
  test('forecast', () => {
    expect(parseForecast({ forecast: [point, { ...point, at: 'x' }] })).toEqual([point]);
    expect(parseForecast({})).toBeNull();
  });
  test('rooms', () => {
    expect(parseRooms({ rooms: [room, { ...room, freeBlocks: [{}] }] })).toEqual({ rooms: [room], liveAvailable: true });
    expect(parseRooms({ rooms: [], liveAvailable: false })).toEqual({ rooms: [], liveAvailable: false });
    expect(parseRooms(null)).toBeNull();
  });
  test('recommendations', () => {
    const bad = [{ ...rec, reasons: 'quiet' }, { ...rec, reasons: [1] }, { ...rec, name: undefined }, { ...rec, buildingId: null }, { ...rec, walkMinutes: '4' }];
    expect(parseRecommendations({ recommendations: [rec, ...bad] })).toEqual([rec]);
    expect(parseRecommendations({ recommendations: [7] })).toBeNull();
  });
});
