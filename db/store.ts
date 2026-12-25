import { neon } from '@neondatabase/serverless';
import { and, desc, eq, gte } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/neon-http';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { DayType, Phase } from '@/lib/types';
import { buildingSummaries, slotChanges } from './schema';

export interface SlotChange {
  capturedAt: Date;
  lid: number;
  eid: number;
  slotStart: Date;
  booked: boolean;
}

export interface BuildingSummary {
  capturedAt: Date;
  lid: number;
  bookedRatioNext2h: number | null;
  bookedRatioToday: number | null;
  phase: Phase;
  dayType: DayType;
  halfHour: number;
}

export interface SnapshotStore {
  /** Latest `booked` per `${eid}|${slotStartISO}` among rows with slot_start >= sinceISO. */
  lastStatuses(lid: number, sinceISO: string): Promise<Map<string, boolean>>;
  insertChanges(rows: SlotChange[]): Promise<void>;
  insertSummary(row: BuildingSummary): Promise<void>;
}

/** Any Postgres Drizzle database (neon-http in production, pglite in tests). */
export type AnyPgDb = PgDatabase<PgQueryResultHKT>;

/** A first run writes every slot of every room, too many for one statement over HTTP. */
const INSERT_CHUNK = 500;

export function drizzleStore(db: AnyPgDb): SnapshotStore {
  return {
    async lastStatuses(lid, sinceISO) {
      const rows = await db
        .selectDistinctOn([slotChanges.eid, slotChanges.slotStart], {
          eid: slotChanges.eid,
          slotStart: slotChanges.slotStart,
          booked: slotChanges.booked,
        })
        .from(slotChanges)
        .where(and(eq(slotChanges.lid, lid), gte(slotChanges.slotStart, new Date(sinceISO))))
        .orderBy(slotChanges.eid, slotChanges.slotStart, desc(slotChanges.capturedAt), desc(slotChanges.id));
      return new Map(rows.map(r => [`${r.eid}|${r.slotStart.toISOString()}`, r.booked]));
    },
    async insertChanges(rows) {
      // Not one transaction: rows missed by a failed chunk differ again on the next run.
      for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
        await db.insert(slotChanges).values(rows.slice(i, i + INSERT_CHUNK));
      }
    },
    async insertSummary(row) {
      await db.insert(buildingSummaries).values(row);
    },
  };
}

let cached: AnyPgDb | undefined;

/** Lazy: nothing connects (or even reads DATABASE_URL) until the first call. */
export function getDb(): AnyPgDb {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  cached = drizzle(neon(url));
  return cached;
}
