import { afterEach, describe, expect, test, vi } from 'vitest';
import { BUILDINGS } from '@/data/buildings';
import { collect } from '@/lib/collect/collect';
import { diffSlots } from '@/lib/collect/diff';
import type { BuildingSummary, SlotChange, SnapshotStore } from '@/db/store';
import type { GridResult, GridSlot } from '@/lib/libcal/grid';
import { fromTorontoLocal } from '@/lib/time';

const slot = (start: string, itemId: number, booked: boolean): GridSlot => ({
  start,
  end: start,
  itemId,
  booked,
});
const key = (s: GridSlot) => `${s.itemId}|${fromTorontoLocal(s.start).toISOString()}`;
const T1 = new Date('2026-10-05T14:00:00Z');
const T2 = new Date('2026-10-05T14:10:00Z');

describe('diffSlots', () => {
  test('first run stores every slot; unchanged second run stores 0; one flip stores 1', () => {
    const slots = [
      slot('2026-10-05 10:00:00', 1, false),
      slot('2026-10-05 10:30:00', 1, true),
      slot('2026-10-05 10:00:00', 2, false),
    ];
    const first = diffSlots(new Map(), slots, 1349, T1);
    expect(first).toHaveLength(3);
    expect(first[0]).toEqual({
      capturedAt: T1,
      lid: 1349,
      eid: 1,
      slotStart: fromTorontoLocal('2026-10-05 10:00:00'),
      booked: false,
    });

    const prev = new Map(slots.map(s => [key(s), s.booked]));
    expect(diffSlots(prev, slots, 1349, T2)).toHaveLength(0);

    const flipped = slots.map((s, i) => (i === 0 ? { ...s, booked: true } : s));
    const changes = diffSlots(prev, flipped, 1349, T2);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ eid: 1, booked: true });
  });
});

function fakeStore() {
  const changes: SlotChange[] = [];
  const summaries: BuildingSummary[] = [];
  const lastStatuses = vi.fn(async () => new Map<string, boolean>());
  const store: SnapshotStore = {
    lastStatuses,
    insertChanges: async rows => void changes.push(...rows),
    insertSummary: async row => void summaries.push(row),
  };
  return { store, changes, summaries, lastStatuses };
}

afterEach(() => vi.restoreAllMocks());

const lids = BUILDINGS.flatMap(b => (b.spacesLid ? [b.spacesLid] : []));

describe('collect', () => {
  // 2026-10-05 is a Monday; 14:00Z = 10:00 Toronto (EDT), a regular-phase weekday.
  const slots = [
    slot('2026-10-05 09:00:00', 1, true), // before now: counts for today only
    slot('2026-10-05 10:00:00', 1, true), // in next 2h window
    slot('2026-10-05 10:30:00', 1, false), // in next 2h window
    slot('2026-10-05 20:00:00', 1, false), // today, outside window
  ];

  test('writes one summary per lid with ratios and phase/dayType/halfHour', async () => {
    const { store, summaries, changes, lastStatuses } = fakeStore();
    const fetchGrid = vi.fn(async (): Promise<GridResult> => ({ ok: true, slots }));
    const res = await collect(store, { now: () => T1, fetchGrid });

    expect(res.map(r => r.lid)).toEqual(lids);
    expect(res.every(r => r.ok && r.changes === 4)).toBe(true);
    expect(summaries).toHaveLength(lids.length);
    expect(summaries[0]).toEqual({
      capturedAt: T1,
      lid: lids[0],
      bookedRatioNext2h: 0.5,
      bookedRatioToday: 0.5,
      phase: 'midterms',
      dayType: 'weekday',
      halfHour: 20,
    });
    expect(changes).toHaveLength(4 * lids.length);
    expect(fetchGrid).toHaveBeenCalledWith(lids[0], '2026-10-05');
    expect(lastStatuses).toHaveBeenCalledWith(lids[0], fromTorontoLocal('2026-10-05 00:00').toISOString());
  });

  test('second run with unchanged slots stores no changes but still a summary', async () => {
    const { store, summaries, lastStatuses } = fakeStore();
    lastStatuses.mockResolvedValue(new Map(slots.map(s => [key(s), s.booked])));
    const res = await collect(store, { now: () => T2, fetchGrid: async () => ({ ok: true, slots }) });
    expect(res.every(r => r.ok && r.changes === 0)).toBe(true);
    expect(summaries).toHaveLength(lids.length);
  });

  test('null today ratio when there are no slots', async () => {
    const { store, summaries } = fakeStore();
    await collect(store, { now: () => T1, fetchGrid: async () => ({ ok: true, slots: [] }) });
    expect(summaries[0]).toMatchObject({ bookedRatioNext2h: null, bookedRatioToday: null });
  });

  test('continues when one lid fails and reports ok:false for it', async () => {
    const { store, summaries } = fakeStore();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchGrid = async (lid: number): Promise<GridResult> =>
      lid === lids[1] ? { ok: false, reason: 'boom' } : { ok: true, slots };
    const res = await collect(store, { now: () => T1, fetchGrid });
    expect(res.find(r => r.lid === lids[1])).toEqual({ lid: lids[1], changes: 0, ok: false, reason: 'boom' });
    expect(err).toHaveBeenCalledWith(`[collect] lid ${lids[1]} failed: boom`);
    expect(res.filter(r => r.ok)).toHaveLength(lids.length - 1);
    expect(summaries.map(s => s.lid)).not.toContain(lids[1]);
    expect(summaries).toHaveLength(lids.length - 1);
  });

  test('a store that throws fails every lid with its message, without rejecting', async () => {
    const { store, summaries } = fakeStore();
    store.insertChanges = async () => {
      throw new Error('db down');
    };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await collect(store, { now: () => T1, fetchGrid: async () => ({ ok: true, slots }) });
    expect(res).toEqual(lids.map(lid => ({ lid, changes: 0, ok: false, reason: 'db down' })));
    expect(summaries).toHaveLength(0);
  });

  test('a throwing fetcher or store for one lid does not stop the others', async () => {
    const { store, summaries } = fakeStore();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchGrid = async (lid: number): Promise<GridResult> => {
      if (lid === lids[0]) throw new Error('network');
      return { ok: true, slots };
    };
    const res = await collect(store, { now: () => T1, fetchGrid });
    expect(res[0]).toEqual({ lid: lids[0], changes: 0, ok: false, reason: 'network' });
    expect(err).toHaveBeenCalledWith(`[collect] lid ${lids[0]} failed: network`);
    expect(summaries).toHaveLength(lids.length - 1);
  });
});

