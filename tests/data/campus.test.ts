import { readFileSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CAMPUS_OVERRIDES, MAP_ALIASES, UNMATCHED_OK } from '@/data/campus-overrides';
import { BUILDINGS } from '@/data/buildings';
import HEIGHTS from '@/data/heights.json';
import { SPOTS } from '@/data/spots';
import { centroid, project } from '@/lib/map/geo';
import { ATTRIBUTION, BBOX, missingFootprints, setHeights } from '@/scripts/fetch-campus';
import type { CampusData } from '@/lib/map/types';

const path = new URL('../../public/campus.json', import.meta.url);
const campus = JSON.parse(readFileSync(path, 'utf8')) as CampusData;

describe('public/campus.json', () => {
  test('has the campus content the map needs and stays small', () => {
    expect(campus.buildings.length).toBeGreaterThan(100);
    expect(campus.roads.length).toBeGreaterThan(0);
    expect(campus.areas.some((a) => a.kind === 'campus')).toBe(true);
    expect(statSync(path).size).toBeLessThanOrEqual(2.5 * 1024 * 1024);
    expect(campus.attribution).toBe(ATTRIBUTION);
  });

  test('every building that has spots has a footprint, or an explicit reasoned exemption', () => {
    const matched = new Set(campus.buildings.map((b) => b.buildingId).filter((id): id is string => !!id));
    const withSpots = [...new Set(SPOTS.map((s) => s.buildingId))];
    expect(missingFootprints(withSpots, matched, MAP_ALIASES, UNMATCHED_OK)).toEqual([]);
    for (const [id, reason] of Object.entries(UNMATCHED_OK)) {
      expect(BUILDINGS.some((b) => b.id === id), `${id} is not a known building`).toBe(true);
      expect(reason.trim().length, `${id} needs a reason`).toBeGreaterThan(10);
      expect(matched.has(id), `${id} has a footprint now, so drop its exemption`).toBe(false);
    }
  });

  test('the business library is aliased to the footprint of the Ivey building, and never claims one itself', () => {
    expect(MAP_ALIASES.business).toBe('ivey');
    const matched = campus.buildings.map((b) => b.buildingId);
    expect(matched).toContain('ivey');
    expect(matched).not.toContain('business');
  });

  test('every hand-made link to a footprint is in it', () => {
    for (const [id, osmId] of Object.entries(CAMPUS_OVERRIDES)) expect(campus.buildings.find((b) => b.osmId === osmId)?.buildingId, id).toBe(id);
  });

  test('every building stands where its outline does, so walking times are right', () => {
    for (const b of campus.buildings) {
      const place = BUILDINGS.find((p) => p.id === b.buildingId);
      if (!place) continue;
      const [x, z] = project(place.coords.lat, place.coords.lng);
      const [cx, cz] = centroid(b.ring);
      expect(Math.hypot(x - cx, z - cz), `metres from ${place.id} to its outline's centre`).toBeLessThan(100);
    }
  });

  test('buildings are as tall as data/heights.json says, which has nearly all of them', () => {
    const again = structuredClone(campus.buildings);
    setHeights(again, HEIGHTS, SPOTS);
    expect(campus.buildings.map((b) => [b.osmId, b.height])).toEqual(again.map((b) => [b.osmId, b.height]));
    expect(campus.buildings.filter((b) => b.osmId in HEIGHTS).length).toBeGreaterThan(campus.buildings.length * 0.95);
  });

  test('a footprint is claimed by at most one building', () => {
    const ids = campus.buildings.map((b) => b.buildingId).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('bounds match the query bbox and every area and road point lies inside', () => {
    const { south, west, north, east } = BBOX;
    const [minX, maxZ] = project(south, west);
    const [maxX, minZ] = project(north, east);
    const b = campus.bounds;
    for (const [got, want] of [[b.minX, minX], [b.maxX, maxX], [b.minZ, minZ], [b.maxZ, maxZ]]) expect(Math.abs(got - want)).toBeLessThanOrEqual(1);
    const pts = [...campus.roads.flatMap((r) => r.line), ...campus.areas.flatMap((a) => a.ring)];
    for (const [x, z] of pts) {
      expect(x).toBeGreaterThanOrEqual(minX - 0.5);
      expect(x).toBeLessThanOrEqual(maxX + 0.5);
      expect(z).toBeGreaterThanOrEqual(minZ - 0.5);
      expect(z).toBeLessThanOrEqual(maxZ + 0.5);
    }
  });
});
