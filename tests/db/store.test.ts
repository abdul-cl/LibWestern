import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { buildingSummaries } from '@/db/schema';
import { drizzleStore, type AnyPgDb, type BuildingSummary, type SnapshotStore } from '@/db/store';

let store: SnapshotStore;
let db: AnyPgDb;

beforeAll(async () => {
  const lite = drizzle(new PGlite());
  await migrate(lite, { migrationsFolder: 'drizzle' });
  db = lite;
  store = drizzleStore(db);
  // PGlite can take longer than the default 10 s to start on a busy machine.
}, 60_000);

describe('drizzleStore (pglite)', () => {
  test('insertChanges then lastStatuses returns the latest booked per key', async () => {
    const a = new Date('2026-10-05T14:00:00Z');
    const b = new Date('2026-10-05T14:10:00Z');
    const s1 = new Date('2026-10-05T15:00:00Z');
    const s2 = new Date('2026-10-05T15:30:00Z');
    await store.insertChanges([
      { capturedAt: a, lid: 1349, eid: 1, slotStart: s1, booked: false },
      { capturedAt: a, lid: 1349, eid: 1, slotStart: s2, booked: false },
      { capturedAt: a, lid: 1348, eid: 9, slotStart: s1, booked: true },
    ]);
    await store.insertChanges([{ capturedAt: b, lid: 1349, eid: 1, slotStart: s1, booked: true }]);
    await store.insertChanges([]);

    const m = await store.lastStatuses(1349, '2026-10-05T00:00:00.000Z');
    expect(m.size).toBe(2);
    expect(m.get(`1|${s1.toISOString()}`)).toBe(true);
    expect(m.get(`1|${s2.toISOString()}`)).toBe(false);

    const since = await store.lastStatuses(1349, s2.toISOString());
    expect([...since.keys()]).toEqual([`1|${s2.toISOString()}`]);
  });

  test('a stored summary reads back as written, nulls included', async () => {
    const row: BuildingSummary = {
      capturedAt: new Date('2026-10-05T14:00:00Z'),
      lid: 1349,
      bookedRatioNext2h: null,
      bookedRatioToday: 0.25,
      phase: 'regular',
      dayType: 'weekday',
      halfHour: 20,
    };
    await store.insertSummary(row);
    const rows = await db.select().from(buildingSummaries);
    expect(rows).toEqual([{ id: expect.any(Number), ...row }]);
  });

  test('large change sets are written in chunks, all of them', async () => {
    const capturedAt = new Date('2026-10-06T14:00:00Z');
    const rows = Array.from({ length: 1201 }, (_, i) => ({
      capturedAt,
      lid: 7,
      eid: i,
      slotStart: new Date('2026-10-06T15:00:00Z'),
      booked: false,
    }));
    const insert = vi.spyOn(db, 'insert');
    await store.insertChanges(rows);
    expect(insert).toHaveBeenCalledTimes(3);
    insert.mockRestore();
    expect((await store.lastStatuses(7, '2026-10-06T00:00:00.000Z')).size).toBe(1201);
  });
});
