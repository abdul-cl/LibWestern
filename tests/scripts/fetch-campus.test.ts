import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildCampusData, ENDPOINTS, fetchOverpass, projectedBbox, type FetchDeps } from '@/scripts/fetch-campus';
import { centroid, ORIGIN } from '@/lib/map/geo';
import type { Building } from '@/lib/types';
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
