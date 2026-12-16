import { index, integer, pgTable, real, serial, smallint, text, timestamp, boolean } from 'drizzle-orm/pg-core';

/** One row per slot status change (or first sighting), not per poll. */
export const slotChanges = pgTable(
  'slot_changes',
  {
    id: serial('id').primaryKey(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
    lid: integer('lid').notNull(),
    eid: integer('eid').notNull(),
    slotStart: timestamp('slot_start', { withTimezone: true }).notNull(),
    booked: boolean('booked').notNull(),
  },
  t => [index('slot_changes_eid_slot_captured_idx').on(t.eid, t.slotStart, t.capturedAt.desc())],
);

/** One row per building per collector run. */
export const buildingSummaries = pgTable('building_summaries', {
  id: serial('id').primaryKey(),
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
  lid: integer('lid').notNull(),
  bookedRatioNext2h: real('booked_ratio_next_2h'),
  bookedRatioToday: real('booked_ratio_today'),
  phase: text('phase').notNull(),
  dayType: text('day_type').notNull(),
  halfHour: smallint('half_hour').notNull(),
});
