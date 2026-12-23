import { afterEach, describe, expect, test, vi } from 'vitest';
import { CAMPUS_ERROR, loadCampus } from '@/lib/map/loadCampus';

afterEach(() => vi.unstubAllGlobals());

const body = { bounds: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, buildings: [], roads: [], areas: [] };

describe('loadCampus', () => {
  test('returns the campus', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
    await expect(loadCampus(new AbortController().signal)).resolves.toEqual(body);
  });
  test('any failure is the one plain message', async () => {
    for (const res of [new Response('<!doctype html>'), new Response('', { status: 404 }), Response.json({})]) {
      vi.stubGlobal('fetch', vi.fn(async () => res));
      await expect(loadCampus(new AbortController().signal)).rejects.toThrow(CAMPUS_ERROR);
    }
  });
});
