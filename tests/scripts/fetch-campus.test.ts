import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  buildCampusData,
  ENDPOINTS,
  fetchOverpass,
  missingFootprints,
  nextCampusFile,
  projectedBbox,
  setHeights,
  type FetchDeps,
} from '@/scripts/fetch-campus';
import { centroid, ORIGIN } from '@/lib/map/geo';
import type { Building, Spot } from '@/lib/types';
import type { XZ } from '@/lib/map/types';

// Trimmed from a real Overpass response for Western's bounding box, captured 2026-12-17.
const fixture: unknown = JSON.parse(readFileSync(new URL('../fixtures/overpass-campus.json', import.meta.url), 'utf8'));

const WELDON = 'way/118764108';
const TAYLOR = 'way/141710485';
const IVEY = 'relation/7379137';
const TINY = 'way/561881393';

/** Inverse of project(), good to well under a metre at campus scale. */
function unproject([x, z]: XZ): { lat: number; lng: number } {
  return { lat: ORIGIN.lat - z / 110540, lng: ORIGIN.lng + x / (Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320) };
}

function lw(id: string, at: XZ): Building {
  return { id, name: id, coords: unproject(at), hours: { source: 'static', scheduleId: 'default-academic' }, isLibrary: false };
}

const base = buildCampusData(fixture, [], {}).data;
const footprint = (osmId: string) => {
  const b = base.buildings.find((x) => x.osmId === osmId);
  if (!b) throw new Error(`fixture is missing ${osmId}`);
  return b;
};

describe('buildCampusData: geometry', () => {
  test('classifies roads by kind with their widths', () => {
    expect(base.roads.map((r) => [r.kind, r.width]).sort()).toEqual([
      ['major', 12],
      ['minor', 7],
      ['path', 3],
    ]);
    for (const r of base.roads) expect(r.line.length).toBeGreaterThanOrEqual(2);
  });

  test('collects grass, pitch, water and the university polygon as areas', () => {
    expect(base.areas.map((a) => a.kind).sort()).toEqual(['campus', 'grass', 'pitch', 'water']);
  });

  test('uses a relation\'s outer ring, with its inner ring as a hole', () => {
    const ivey = footprint(IVEY);
    expect(ivey.ring).toHaveLength(72); // 73 closed-ring nodes minus the repeated end
    expect(ivey.holes).toHaveLength(1);
    expect(ivey.holes![0]).toHaveLength(53);
    expect(ivey.name).toBe('Richard Ivey Building');
  });

  test('drops buildings under 15 m2', () => {
    expect(base.buildings.map((b) => b.osmId).sort()).toEqual([IVEY, TAYLOR, WELDON].sort());
    expect(base.buildings.some((b) => b.osmId === TINY)).toBe(false);
  });

  test('flags buildings inside the university polygon as campus and gives them a height', () => {
    const weldon = footprint(WELDON);
    expect(weldon.campus).toBe(true);
    expect(weldon.levels).toBeGreaterThanOrEqual(1);
    expect(weldon.height).toBeGreaterThan(0);
  });

  test('bounds are the projected query bbox, and areas and roads stay inside it', () => {
    expect(base.bounds).toEqual(projectedBbox());
    const { minX, maxX, minZ, maxZ } = base.bounds;
    for (const [x, z] of [...base.roads.flatMap((r) => r.line), ...base.areas.flatMap((a) => a.ring)]) {
      expect(x).toBeGreaterThanOrEqual(minX);
      expect(x).toBeLessThanOrEqual(maxX);
      expect(z).toBeGreaterThanOrEqual(minZ);
      expect(z).toBeLessThanOrEqual(maxZ);
    }
    for (const [x, z] of base.buildings.flatMap((b) => b.ring)) {
      expect(Math.abs(x * 10 - Math.round(x * 10))).toBeLessThan(1e-6);
      expect(Math.abs(z * 10 - Math.round(z * 10))).toBeLessThan(1e-6);
    }
    expect(base.attribution).toContain('OpenStreetMap');
  });
});

describe('buildCampusData: matching', () => {
  const weldonC = centroid(footprint(WELDON).ring);
  const taylor = footprint(TAYLOR);
  const taylorMaxX = Math.max(...taylor.ring.map((p) => p[0]));
  const taylorC = centroid(taylor.ring);

  test('matches by containment', () => {
    const { data, unmatched } = buildCampusData(fixture, [lw('weldon', weldonC)], {});
    expect(unmatched).toEqual([]);
    expect(data.buildings.find((b) => b.osmId === WELDON)?.buildingId).toBe('weldon');
  });

  test('falls back to the nearest footprint within 80 m', () => {
    const outside: XZ = [taylorMaxX + 40, taylorC[1]];
    const { data, unmatched } = buildCampusData(fixture, [lw('taylor', outside)], {});
    expect(unmatched).toEqual([]);
    expect(data.buildings.find((b) => b.osmId === TAYLOR)?.buildingId).toBe('taylor');
  });

  test('leaves a building more than 80 m from every footprint unmatched', () => {
    const far: XZ = [taylorMaxX + 400, taylorC[1] - 400];
    const { data, unmatched } = buildCampusData(fixture, [lw('nowhere', far)], {});
    expect(unmatched).toEqual(['nowhere']);
    expect(data.buildings.every((b) => b.buildingId === undefined)).toBe(true);
  });

  test('an override wins over position, and an override to a missing footprint is unmatched', () => {
    const far: XZ = [taylorMaxX + 400, taylorC[1] - 400];
    const ok = buildCampusData(fixture, [lw('ivey', far)], { ivey: IVEY });
    expect(ok.unmatched).toEqual([]);
    expect(ok.data.buildings.find((b) => b.osmId === IVEY)?.buildingId).toBe('ivey');
    const bad = buildCampusData(fixture, [lw('ghost', weldonC)], { ghost: 'way/1' });
    expect(bad.unmatched).toEqual(['ghost']);
  });

  test('an aliased building never claims a footprint', () => {
    const { data, unmatched } = buildCampusData(fixture, [lw('weldon', weldonC), lw('ivey', weldonC)], {}, { ivey: 'business' });
    expect(unmatched).toEqual([]);
    expect(data.buildings.find((b) => b.osmId === WELDON)?.buildingId).toBe('weldon');
  });

  test('a footprint takes one building only: the nearer centroid wins, the other is unmatched', () => {
    const ring = footprint(WELDON).ring;
    const nearer: XZ = [weldonC[0] + 1, weldonC[1]];
    const further = ring.find((p) => Math.hypot(p[0] - weldonC[0], p[1] - weldonC[1]) > 8)!;
    const inside: XZ = [(further[0] + weldonC[0]) / 2, (further[1] + weldonC[1]) / 2];
    const { data, unmatched } = buildCampusData(fixture, [lw('b-far', inside), lw('a-near', nearer)], {});
    expect(data.buildings.find((b) => b.osmId === WELDON)?.buildingId).toBe('a-near');
    expect(unmatched).toEqual(['b-far']);
  });
});

// Synthetic elements in local metres, for shapes the captured fixture does not contain.
const geom = (pts: XZ[]) => pts.map((p) => { const { lat, lng } = unproject(p); return { lat, lon: lng }; });
const box = (x: number, z: number, size: number): XZ[] => [[x, z], [x + size, z], [x + size, z + size], [x, z + size], [x, z]];
const way = (id: number, tags: Record<string, string>, pts: XZ[]) => ({ type: 'way', id, tags, geometry: geom(pts) });
const relation = (id: number, tags: Record<string, string>, members: Array<[string, XZ[]]>) => ({
  type: 'relation',
  id,
  tags,
  members: members.map(([role, pts]) => ({ type: 'way', role, geometry: geom(pts) })),
});
const build = (...elements: unknown[]) => buildCampusData({ elements }, [], {}).data;

describe('buildCampusData: university land', () => {
  test.each([
    ['grass', { landuse: 'grass' }],
    ['pitch', { leisure: 'pitch' }],
    ['grass', { leisure: 'garden' }],
  ] as const)('tagged as %s is drawn as that and still counts as campus', (kind, surface) => {
    const data = build(way(1, { amenity: 'university', ...surface }, box(0, 0, 100)), way(2, { building: 'yes' }, box(10, 10, 20)));
    expect(data.areas.map((a) => a.kind).sort()).toEqual(['campus', kind].sort());
    expect(data.buildings[0].campus).toBe(true);
  });
});

describe('buildCampusData: multi-part outlines', () => {
  const small = box(0, 0, 20);
  const big = box(100, 0, 60);
  const hole = box(110, 10, 10);

  test('an outline split across several ways is stitched, whichever way each runs', () => {
    const data = build(
      relation(5, { building: 'yes' }, [
        ['outer', [[0, 0], [20, 0], [20, 20]]],
        ['outer', [[0, 0], [0, 20], [20, 20]]],
      ]),
    );
    expect(data.buildings).toHaveLength(1);
    expect(data.buildings[0].ring).toHaveLength(4);
  });

  test('every outer ring becomes a footprint, the largest keeping the plain id, and holes stay with their ring', () => {
    const data = build(relation(5, { building: 'yes', name: 'Twin' }, [['outer', small], ['outer', big], ['inner', hole]]));
    expect(data.buildings.map((b) => [b.osmId, b.name, b.holes?.length ?? 0])).toEqual([
      ['relation/5', 'Twin', 1],
      ['relation/5/2', 'Twin', 0],
    ]);
  });

  test('an override to a multi-part relation claims its largest part', () => {
    const json = { elements: [relation(5, { building: 'yes' }, [['outer', small], ['outer', big]])] };
    const { data } = buildCampusData(json, [lw('x', [0, 0])], { x: 'relation/5' });
    expect(data.buildings.map((b) => [b.osmId, b.buildingId])).toEqual([
      ['relation/5', 'x'],
      ['relation/5/2', undefined],
    ]);
  });

  test('every part of a multi-part university outline counts as campus', () => {
    const data = build(
      relation(5, { amenity: 'university' }, [['outer', small], ['outer', big]]),
      way(1, { building: 'yes' }, box(5, 5, 8)),
      way(2, { building: 'yes' }, box(130, 30, 8)),
    );
    expect(data.areas.map((a) => a.kind)).toEqual(['campus', 'campus']);
    expect(data.buildings.map((b) => b.campus)).toEqual([true, true]);
  });
});

describe('setHeights', () => {
  const spot = (buildingId: string, floor: string, kind: Spot['kind'] = 'library-floor') => ({ buildingId, floor, kind }) as Spot;
  const heightsOf = (measured: Record<string, number>, spots: Spot[] = []) => {
    const { buildings } = build(way(1, { building: 'yes', height: '9' }, box(0, 0, 20)), way(2, { building: 'yes', height: '9' }, box(50, 0, 20)));
    buildings[0].buildingId = 'ivey';
    setHeights(buildings, measured, spots);
    return buildings.map((b) => b.height);
  };

  test('a measured height replaces the one from the tags, which stays where nothing was measured', () => {
    expect(heightsOf({ 'way/1': 13.5 })).toEqual([13.5, 9]);
    expect(heightsOf({ 'way/2': 4.2 })).toEqual([9, 4.2]);
  });

  test('a study building has room for its floors, but is no taller than measured for the rooms that are booked', () => {
    const five = ['Basement', 'Main', '2nd', '3rd', '4th'].map((floor) => spot('ivey', floor));
    expect(heightsOf({ 'way/1': 7 }, five)[0]).toBe(11.5);
    expect(heightsOf({ 'way/1': 13.5 }, five)[0]).toBe(13.5);
    expect(heightsOf({ 'way/1': 7 }, [...five.slice(0, 2), spot('ivey', '2nd', 'bookable-room'), spot('ivey', '3rd', 'bookable-room')])[0]).toBe(7);
  });

  test('floors of a place that is shown as part of another building count for that one', () => {
    expect(heightsOf({ 'way/1': 3 }, [spot('ivey', 'Main'), spot('business', 'Main'), spot('business', '2nd')])[0]).toBe(4.6);
  });
});

describe('regenerating', () => {
  const elements = [
    way(2, { building: 'yes' }, box(50, 50, 20)),
    way(1, { building: 'yes' }, box(0, 0, 20)),
    way(3, { landuse: 'grass' }, box(0, 100, 20)),
  ];

  test('the order a mirror returns elements in does not change the output', () => {
    const at = (els: unknown[]) => ({ ...build(...els), generatedAt: '' });
    expect(at([...elements].reverse())).toEqual(at(elements));
  });

  test('unchanged data keeps the existing file, whatever the time', () => {
    const old = JSON.stringify({ ...build(...elements), generatedAt: '2020-01-01T00:00:00.000Z' });
    expect(nextCampusFile(build(...elements), old)).toBeNull();
  });

  test('changed data, no file, or an unreadable file is written', () => {
    const data = build(...elements);
    const old = JSON.stringify(build(elements[0]));
    for (const previous of [old, null, 'not json', 'null']) expect(nextCampusFile(data, previous)).toBe(JSON.stringify(data));
  });
});

describe('missingFootprints', () => {
  const aliases = { ivey: 'business' };

  test('lists spot buildings with no footprint of their own, alias or exemption', () => {
    const ids = ['weldon', 'ivey', 'annex', 'ghost'];
    expect(missingFootprints(ids, ['weldon', 'business'], aliases, { annex: 'inside another building' })).toEqual(['ghost']);
  });

  test('an alias to an unmatched building is still missing', () => {
    expect(missingFootprints(['ivey'], [], aliases, {})).toEqual(['ivey']);
  });
});

describe('fetchOverpass', () => {
  const html = '<?xml version="1.0"?><!DOCTYPE html><html>server error</html>';
  const ok = JSON.stringify({ elements: [{ type: 'way', id: 1 }] });

  function deps(responses: Array<Response | Error>) {
    const calls: string[] = [];
    const sleeps: number[] = [];
    const d: FetchDeps = {
      fetchFn: async (url) => {
        calls.push(url);
        const r = responses[Math.min(calls.length - 1, responses.length - 1)];
        if (r instanceof Error) throw r;
        return r.clone();
      },
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      log: () => {},
    };
    return { d, calls, sleeps };
  }

  test('rotates endpoints and backs off 5 s, 10 s past 502, an HTML error page and a network error', async () => {
    const { d, calls, sleeps } = deps([new Response('at capacity', { status: 502 }), new Response(html, { status: 200 }), new Error('boom'), new Response(ok)]);
    const res = await fetchOverpass(d, 'q');
    expect(res.endpoint).toBe(ENDPOINTS[0]); // the 4th attempt wraps back to the first mirror
    expect(calls).toEqual([ENDPOINTS[0], ENDPOINTS[1], ENDPOINTS[2], ENDPOINTS[0]]);
    expect(sleeps).toEqual([5000, 10000, 20000]);
  });

  test('an empty element list counts as a failure', async () => {
    const { d, calls } = deps([new Response(JSON.stringify({ elements: [] })), new Response(ok)]);
    await fetchOverpass(d, 'q');
    expect(calls).toHaveLength(2);
  });

  test('a response with a runtime-error remark counts as a failure', async () => {
    const partial = JSON.stringify({ remark: 'runtime error: Query timed out', elements: [{ type: 'way', id: 1 }] });
    const { d, calls } = deps([new Response(partial), new Response(ok)]);
    await fetchOverpass(d, 'q');
    expect(calls).toHaveLength(2);
  });

  test('gives up after 6 attempts with doubling backoff', async () => {
    const { d, calls, sleeps } = deps([new Response('nope', { status: 502 })]);
    await expect(fetchOverpass(d, 'q')).rejects.toThrow(/All Overpass attempts failed/);
    expect(calls).toHaveLength(6);
    expect(sleeps).toEqual([5000, 10000, 20000, 40000, 80000]);
  });
});
