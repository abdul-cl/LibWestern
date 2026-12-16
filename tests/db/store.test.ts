import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, test } from 'vitest';
import { drizzleStore, type SnapshotStore } from '@/db/store';

let store: SnapshotStore;

beforeAll(async () => {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: 'drizzle' });
  store = drizzleStore(db);
});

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

  test('insertSummary stores a row including nulls', async () => {
    await store.insertSummary({
      capturedAt: new Date('2026-10-05T14:00:00Z'),
      lid: 1349,
      bookedRatioNext2h: null,
      bookedRatioToday: 0.25,
      phase: 'regular',
      dayType: 'weekday',
      halfHour: 20,
    });
  });
});
