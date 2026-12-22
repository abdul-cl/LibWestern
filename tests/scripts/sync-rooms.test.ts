import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parseAllspaces } from '@/scripts/sync-rooms';

// Fixture captured from https://calendar.lib.uwo.ca/allspaces on 2026-12-16.
const html = readFileSync(new URL('../fixtures/allspaces.html', import.meta.url), 'utf8');

describe('parseAllspaces', () => {
  const rooms = parseAllspaces(html);

  test('finds every bookable room in the capture', () => {
    expect(rooms).toHaveLength(36);
  });

  test('decodes name, grouping, capacity and lid', () => {
    expect(rooms.find((r) => r.eid === 9331)).toEqual({
      eid: 9331,
      lid: 1347,
      name: 'Blackburn 2251C',
      capacity: 8,
      grouping: 'Business Library Study Rooms',
    });
  });

  test('groups rooms by library', () => {
    expect(rooms.filter((r) => r.lid === 1349)).toHaveLength(17);
    expect(rooms.filter((r) => r.lid === 1348)).toHaveLength(17);
    expect(rooms.filter((r) => r.lid === 1347)).toHaveLength(2);
  });

  test('eids are unique', () => {
    expect(new Set(rooms.map((r) => r.eid)).size).toBe(rooms.length);
  });

  test('names the room whose script cannot be parsed', () => {
    const block = (grouping: string) => `resources.push({ eid: 5, lid: 1349, capacity: 4, grouping: "${grouping}" });`;
    expect(() => parseAllspaces('resourceNameIdMap["eid_5"] = "Bad\\x41";' + block('g'))).toThrow(/eid 5/);
    expect(() => parseAllspaces('resourceNameIdMap["eid_5"] = "Room A";' + block('Bad\\x41'))).toThrow(/Room A \(eid 5\)/);
  });

  test('returns an empty list for a page with no resources', () => {
    expect(parseAllspaces('<html>maintenance</html>')).toEqual([]);
  });
});
