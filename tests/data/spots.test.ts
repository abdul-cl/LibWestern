import { describe, expect, test } from 'vitest';
import { BUILDINGS } from '@/data/buildings';
import { onMap } from '@/data/campus-overrides';
import { FLOOR_PLANS } from '@/data/floors';
import { STATIC_SCHEDULES } from '@/data/hours';
import { LIBCAL_ROOMS } from '@/data/rooms.generated';
import { SPOTS } from '@/data/spots';
import { atTables } from '@/lib/floors/crowd';
import { areaSeats, spotOf } from '@/lib/floors/plan';
import { staticLookup } from '@/lib/hours';
import { nameWithin } from '@/lib/names';
import hoursFeed from '../fixtures/libcal-hours.json';

// Locations in the hours feed that are not places to sit:
//  6316 Chat and 8326 Info Desk are virtual/service points.
//  2994 Archives (ARCC): its reading room is for consulting archival material, and Western Libraries' study-space pages
//  list no general study seating there (https://www.lib.uwo.ca/accessibility/physicalspaces.html), so it has no floor spot.
const NO_STUDY_FLOOR = new Set([6316, 8326, 2994]);
// The fixture also has two hand-added test locations (status "24hours"/"text"); use the real library lids instead.
const REAL_LIBRARY_LIDS = [2994, 2995, 2996, 2997, 2998, 3000, 3003, 6316, 8326];

describe('catalogue', () => {
  test('spot ids are unique lowercase slugs', () => {
    const ids = SPOTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test('building ids are unique', () => {
    expect(new Set(BUILDINGS.map((b) => b.id)).size).toBe(BUILDINGS.length);
  });

  test('every spot.buildingId exists; every building has coords inside the campus box', () => {
    const ids = new Set(BUILDINGS.map((b) => b.id));
    for (const s of SPOTS) expect(ids.has(s.buildingId), s.id).toBe(true);
    for (const b of BUILDINGS) {
      expect(b.coords.lat, b.id).toBeGreaterThan(42.995);
      expect(b.coords.lat, b.id).toBeLessThan(43.02);
      expect(b.coords.lng, b.id).toBeGreaterThan(-81.295);
      expect(b.coords.lng, b.id).toBeLessThan(-81.255);
    }
    for (const s of SPOTS) {
      if (!s.coords) continue;
      expect(s.coords.lat, s.id).toBeGreaterThan(42.995);
      expect(s.coords.lat, s.id).toBeLessThan(43.02);
      expect(s.coords.lng, s.id).toBeGreaterThan(-81.295);
      expect(s.coords.lng, s.id).toBeLessThan(-81.255);
    }
  });

  test('every bookable-room spot has libcal.eid present in LIBCAL_ROOMS and vice versa', () => {
    const roomEids = new Set(LIBCAL_ROOMS.map((r) => r.eid));
    const spotEids = SPOTS.filter((s) => s.kind === 'bookable-room').map((s) => s.libcal?.eid);
    expect(spotEids.every((e) => e !== undefined && roomEids.has(e))).toBe(true);
    expect(new Set(spotEids)).toEqual(roomEids);
    expect(spotEids).toHaveLength(LIBCAL_ROOMS.length);
    for (const s of SPOTS.filter((x) => x.kind === 'bookable-room')) {
      const room = LIBCAL_ROOMS.find((r) => r.eid === s.libcal?.eid)!;
      expect(s.libcal?.lid).toBe(room.lid);
      expect(s.seats).toBe(room.capacity);
    }
  });

  test('the rooms that not everyone may book say who may', () => {
    const some = SPOTS.filter(s => s.onlyFor !== undefined && s.kind === 'bookable-room').map(s => [s.name, s.onlyFor]);
    expect(some).toEqual([
      ['Weldon Scholars Lab 7A', 'Graduate Student Commons members'],
      ['Weldon Scholars Lab 9A', 'Graduate Student Commons members'],
      ['Weldon Family Room', 'people with children'],
    ]);
  });

  test('rooms that have to be booked say where, on Western\'s own sites, and who for', () => {
    const booked = SPOTS.filter((s) => s.bookAt !== undefined);
    expect(booked.length).toBeGreaterThan(0);
    for (const s of booked) {
      expect(new URL(s.bookAt!).protocol, s.id).toBe('https:');
      expect(new URL(s.bookAt!).hostname, s.id).toMatch(/\.uwo\.ca$/);
      expect(s.kind, s.id).toBe('informal');
      expect(s.onlyFor, s.id).toBeTruthy();
    }
  });

  test('every static hours ref exists in STATIC_SCHEDULES', () => {
    for (const { id, hours } of [...BUILDINGS, ...SPOTS]) if (hours?.source === 'static') expect(STATIC_SCHEDULES[hours.scheduleId], id).toBeDefined();
  });

  test('at least one informal spot is gem: true and every informal spot has a tip', () => {
    const informal = SPOTS.filter((s) => s.kind === 'informal');
    expect(informal.some((s) => s.gem === true)).toBe(true);
    for (const s of informal) expect(s.tip, s.id).toBeTruthy();
  });

  test('every library in the hours feed except Chat/Info Desk/Archives has at least one library-floor spot', () => {
    const feedLids = new Set((hoursFeed.locations as { lid: number }[]).map((l) => l.lid));
    for (const lid of REAL_LIBRARY_LIDS) expect(feedLids.has(lid), `lid ${lid} in fixture`).toBe(true);
    for (const lid of REAL_LIBRARY_LIDS.filter((l) => !NO_STUDY_FLOOR.has(l))) {
      const building = BUILDINGS.find((b) => b.hours.source === 'libcal' && b.hours.lid === lid);
      expect(building, `building for lid ${lid}`).toBeDefined();
      expect(SPOTS.some((s) => s.kind === 'library-floor' && s.buildingId === building!.id), `lid ${lid}`).toBe(true);
    }
  });

  test('the floors of a library add up to the seats the Libraries publish', () => {
    // Weldon: over 900 where talking is fine, around 300 quiet, over 450 silent, and the Silent Study Room's 90.
    // Taylor: 1,000. Business: 180, of which 16 are in its two bookable rooms.
    for (const [id, published] of [['weldon', 1740], ['taylor', 1000], ['business', 164]] as const) {
      const seats = SPOTS.filter((s) => s.buildingId === id && s.kind === 'library-floor').reduce((sum, s) => sum + s.seats, 0);
      expect(Math.abs(seats - published) / published, `${id} has ${seats}`).toBeLessThan(0.05);
    }
  });

  test('Weldon has a 2nd floor and no closed floors', () => {
    expect(SPOTS.find((s) => s.id === 'weldon-2')?.buildingId).toBe('weldon');
    expect(SPOTS.filter((s) => s.buildingId === 'weldon' && s.closed)).toEqual([]);
  });

  test('every LibCal room lid is some building\'s spacesLid', () => {
    for (const r of LIBCAL_ROOMS) expect(BUILDINGS.some((b) => b.spacesLid === r.lid), `lid ${r.lid}`).toBe(true);
  });

  test('seats are positive, and no place is said to be very different from others of its kind', () => {
    for (const s of SPOTS) {
      expect(s.seats, s.id).toBeGreaterThan(0);
      expect(Math.abs(s.pull ?? 0), s.id).toBeLessThan(2);
    }
  });

  test('isLibrary agrees with the spots: library floors only in libraries, informal spots only outside, or on a floor of their own', () => {
    const byId = new Map(BUILDINGS.map((b) => [b.id, b]));
    for (const s of SPOTS.filter((x) => x.kind === 'library-floor')) expect(byId.get(s.buildingId)?.isLibrary, s.id).toBe(true);
    const shelves = new Set(SPOTS.filter((x) => x.kind === 'library-floor').map((x) => `${x.buildingId} ${x.floor}`));
    for (const s of SPOTS.filter((x) => x.kind === 'informal')) expect(shelves.has(`${s.buildingId} ${s.floor}`), s.id).toBe(false);
  });

  test('every libcal hours ref exists in the hours feed', () => {
    const feedLids = new Set((hoursFeed.locations as { lid: number }[]).map((l) => l.lid));
    for (const b of BUILDINGS) if (b.hours.source === 'libcal') expect(feedLids.has(b.hours.lid), b.id).toBe(true);
  });

  test('confidence labelling is honest', () => {
    for (const s of SPOTS) {
      if (s.seatsSource === 'estimated') expect(s.confidence, s.id).not.toBe('high');
      // A lecture hall's seats are published, but when it is free is a guess.
      if (s.seatsSource === 'official' && s.profile !== 'lecture-hall') expect(['medium', 'high'], s.id).toContain(s.confidence);
    }
  });

  test('lecture-hall spots exist and are all low confidence', () => {
    const halls = SPOTS.filter((s) => s.profile === 'lecture-hall');
    expect(halls.length).toBeGreaterThanOrEqual(3);
    for (const s of halls) {
      expect(s.confidence, s.id).toBe('low');
      expect(s.tip, s.id).toMatch(/no class/i);
    }
  });
});

describe('user-facing tips', () => {
  test('no citation keys or developer notes in tips', () => {
    for (const s of SPOTS) {
      if (!s.tip) continue;
      expect(s.tip, s.id).not.toMatch(/\[[A-Za-z0-9]+\]/);
      expect(s.tip, s.id).not.toMatch(/we use|building hours/i);
    }
  });
});

describe('static schedules', () => {
  test('every schedule is closed through winter break and reopens Jan 4, the Rec Centre a day sooner', () => {
    for (const s of Object.values(STATIC_SCHEDULES)) {
      const look = staticLookup(s);
      for (const d of ['2026-12-23', '2026-12-24', '2026-12-31', '2027-01-02']) {
        expect(look(d), `${s.id} ${d}`).toBeNull();
      }
      expect(look('2027-01-03') === null, s.id).toBe(s.id !== 'rec-centre');
      expect(s.overrides?.['2027-01-04'], s.id).toBeUndefined();
      expect(s.overrides?.['2026-12-22'], s.id).toBeUndefined();
    }
  });

  test('the generic one and those with two answers are approximate; those a library publishes are not', () => {
    expect(STATIC_SCHEDULES['default-academic'].approximate).toBe(true);
    expect(STATIC_SCHEDULES.ucc.approximate).toBe(true);
    for (const id of ['ucc-spoke', 'kings-library', 'huron-library', 'rec-centre']) expect(STATIC_SCHEDULES[id].approximate, id).toBeUndefined();
  });
});

describe('names', () => {
  test('every building has a short name of at most 18 characters, each used once', () => {
    const short = BUILDINGS.map((b) => b.shortName);
    for (const b of BUILDINGS) {
      expect(b.shortName, b.id).toBeTruthy();
      expect(b.shortName!.length, b.id).toBeLessThanOrEqual(18);
    }
    expect(new Set(short).size).toBe(short.length);
  });

  test('a spot name read inside its building is never a leftover fragment', () => {
    const byId = new Map(BUILDINGS.map((b) => [b.id, b]));
    for (const s of SPOTS) {
      expect(nameWithin(s.name, byId.get(s.buildingId)!), s.id).not.toMatch(/^([(&:]|(Centre|College|Building|Engineering)\b)/);
      expect(s.name, s.id).not.toMatch(/:|\u00b7/);
    }
  });
});

describe('supported claims', () => {
  test('no spot is tagged late-night: none of them has a published late closing time', () => {
    for (const s of SPOTS) expect(s.vibe ?? [], s.id).not.toContain('late-night');
  });

  test('every bookable room lists outlets in its own array', () => {
    const rooms = SPOTS.filter((s) => s.kind === 'bookable-room');
    for (const s of rooms) expect(s.amenities, s.id).toContain('outlets');
    expect(new Set(rooms.map((s) => s.amenities)).size).toBe(rooms.length);
  });

  test('spots with no source for outlets do not claim them', () => {
    const unsupported = SPOTS.filter(
      (s) => ['nsc-lecture-halls', 'middlesex-lecture-halls', 'ssc-lecture-halls', 'pab-lounge', 'pab-upper-atrium', 'fims-nursing-atrium', 'spencer-davincis', 'ues-lounge', 'wirb-main', 'thompson-halls', 'rec-centre-lounge', 'nsc-tables', 'igab-atrium'].includes(s.id),
    );
    expect(unsupported).toHaveLength(13);
    for (const s of unsupported) expect(s.amenities, s.id).not.toContain('outlets');
  });

  test('tips carry no developer notes or unsupported hedges', () => {
    for (const s of SPOTS) expect(s.tip ?? '', s.id).not.toMatch(/verified|published|may be|estimated|\u00b7/i);
  });
});

describe('how full places get', () => {
  test('the share of a spot at tables is that of its floor plan', async () => {
    for (const load of Object.values(FLOOR_PLANS)) {
      const { buildingId, floors } = await load();
      for (const { floor, areas } of floors) {
        const here = SPOTS.filter(s => onMap(s.buildingId) === onMap(buildingId) && s.floor === floor && s.kind !== 'bookable-room');
        for (const spot of here) {
          const own = areas.filter(a => spotOf(a, here) === spot);
          const seats = own.reduce((n, a) => n + areaSeats(a), 0);
          const tables = own.reduce((n, a) => n + areaSeats(a) * atTables(a), 0) / seats;
          // Rooms that have to be booked have no chance to work out.
          if (!spot.bookAt) expect(Math.abs((spot.atTables ?? 0) - tables), spot.id).toBeLessThan(0.11);
        }
      }
    }
  });
});
