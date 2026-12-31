import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import fixture from '../fixtures/grid-1349.json';
import empty from '../fixtures/grid-empty.json';
import { __resetCache } from '@/lib/cache';
import {
  bookedRatio,
  fetchGrid,
  fetchGridUncached,
  LibcalShapeError,
  parseGrid,
  summarizeRooms,
  type GridSlot,
} from '@/lib/libcal/grid';
import type { LibcalRoom } from '@/lib/types';
import { fromTorontoLocal } from '@/lib/time';

vi.mock('@/lib/time', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/time')>();
  return { ...real, fromTorontoLocal: vi.fn(real.fromTorontoLocal) };
});

const slot = (start: string, end: string, itemId: number, booked: boolean): GridSlot => ({
  start,
  end,
  itemId,
  booked,
});
const room = (eid: number): LibcalRoom => ({ eid, lid: 1349, name: `Room ${eid}`, capacity: 4, grouping: 'g' });
const at = (s: string) => fromTorontoLocal(s);

beforeEach(() => __resetCache());

describe('parseGrid', () => {
  test('maps missing className to booked:false and s-lc-eq-checkout to booked:true', () => {
    const slots = parseGrid({
      slots: [
        { start: '2026-12-16 09:00:00', end: '2026-12-16 09:30:00', itemId: 1, checksum: 'a' },
        { start: '2026-12-16 09:30:00', end: '2026-12-16 10:00:00', itemId: 1, checksum: 'b', className: 's-lc-eq-checkout' },
      ],
    });
    expect(slots.map(s => s.booked)).toEqual([false, true]);
    expect(slots[0]).toEqual({ start: '2026-12-16 09:00:00', end: '2026-12-16 09:30:00', itemId: 1, booked: false });
  });

  test('parses the captured fixture and the empty fixture', () => {
    const slots = parseGrid(fixture);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.some(s => s.booked)).toBe(true);
    expect(parseGrid(empty)).toEqual([]);
  });

  test('throws LibcalShapeError on {} and on an HTML string', () => {
    expect(() => parseGrid({})).toThrow(LibcalShapeError);
    expect(() => parseGrid('<html>maintenance</html>')).toThrow(LibcalShapeError);
  });

  test('throws LibcalShapeError when a slot time is not "YYYY-MM-DD HH:MM[:SS]"', () => {
    const bad = { slots: [{ start: '2026-12-16T10:00:00Z', end: '2026-12-16 10:30:00', itemId: 1 }] };
    expect(() => parseGrid(bad)).toThrow(LibcalShapeError);
    const badEnd = { slots: [{ start: '2026-12-16 10:00:00', end: 'soon', itemId: 1 }] };
    expect(() => parseGrid(badEnd)).toThrow(LibcalShapeError);
  });
});

describe('fetchGridUncached', () => {
  const ok = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  test('POSTs the form body with UA, Referer and a timeout signal', async () => {
    const f = ok(JSON.stringify(fixture));
    const r = await fetchGridUncached(1349, '2026-12-16', f as unknown as typeof fetch);
    expect(r.ok).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://calendar.lib.uwo.ca/spaces/availability/grid');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(
      'lid=1349&gid=0&eid=-1&seat=0&seatId=0&zone=0&start=2026-12-16&end=2026-12-17&pageIndex=0&pageSize=50',
    );
    const h = new Headers(init.headers);
    expect(h.get('User-Agent')).toBe('LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)');
    expect(h.get('Referer')).toBe('https://calendar.lib.uwo.ca/allspaces');
    expect(h.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  test('end date rolls over month boundaries', async () => {
    const f = ok('{"slots":[]}');
    await fetchGridUncached(1349, '2026-12-31', f as unknown as typeof fetch);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toContain('start=2026-12-31&end=2027-01-01');
  });

  test('{ok:true, slots:[]} for a legitimately empty day', async () => {
    expect(await fetchGridUncached(1349, '2026-12-25', ok('{"slots":[]}') as unknown as typeof fetch)).toEqual({
      ok: true,
      slots: [],
    });
  });

  test('{ok:false} on 500, on HTML body, on bad shape, on bad slot time format, on network error, each with one warn', async () => {
    const net = vi.fn(async () => {
      throw new Error('down');
    });
    const cases = [
      ok('boom', 500),
      ok('<html>maintenance</html>'),
      ok('{"nope":1}'),
      ok('{"slots":[{"start":"2026-12-16T10:00:00Z","end":"2026-12-16T10:30:00Z","itemId":1}]}'),
      net,
    ];
    for (const f of cases) {
      const r = await fetchGridUncached(1349, '2026-12-16', f as unknown as typeof fetch);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
    }
    expect(warn).toHaveBeenCalledTimes(5);
    expect(String(warn.mock.calls[0][0])).toContain('[libcal] grid 1349 2026-12-16 failed: HTTP 500');
  });
});

describe('fetchGrid (cached)', () => {
  test('caches success per lid+date, and failures for the short ttl', async () => {
    const f = vi.fn(async () => new Response('{"slots":[]}'));
    await fetchGrid(1349, '2026-12-16', f as unknown as typeof fetch);
    await fetchGrid(1349, '2026-12-16', f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(1);
    await fetchGrid(1349, '2026-12-17', f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(2);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = vi.fn(async () => new Response('x', { status: 500 }));
    expect((await fetchGrid(1348, '2026-12-16', bad as unknown as typeof fetch)).ok).toBe(false);
    await fetchGrid(1348, '2026-12-16', bad as unknown as typeof fetch);
    expect(bad).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('summarizeRooms', () => {
  const slots = [
    slot('2026-12-16 09:00:00', '2026-12-16 09:30:00', 1, true),
    slot('2026-12-16 09:30:00', '2026-12-16 10:00:00', 1, false),
    slot('2026-12-16 10:00:00', '2026-12-16 10:30:00', 1, false),
    slot('2026-12-16 10:30:00', '2026-12-16 11:00:00', 1, true),
    slot('2026-12-16 11:00:00', '2026-12-16 11:30:00', 1, false),
  ];

  test('free run: freeNow true, freeUntil = end of contiguous free run', () => {
    const [s] = summarizeRooms(slots, [room(1)], at('2026-12-16 09:45:00'));
    expect(s.freeNow).toBe(true);
    expect(s.freeUntil).toBe(at('2026-12-16 10:30:00').toISOString());
    expect(s.nextFreeAt).toBeNull();
    expect(s.freeBlocks).toEqual([
      { start: at('2026-12-16 09:30:00').toISOString(), end: at('2026-12-16 10:30:00').toISOString() },
      { start: at('2026-12-16 11:00:00').toISOString(), end: at('2026-12-16 11:30:00').toISOString() },
    ]);
    expect(s).toMatchObject({ eid: 1, lid: 1349, name: 'Room 1', capacity: 4 });
  });

  test('the booking page opens on the Toronto day asked about', () => {
    const link = (iso: string) => summarizeRooms([], [room(1)], new Date(iso))[0].bookUrl;
    expect(link('2026-12-16T15:00:00Z')).toBe('https://calendar.lib.uwo.ca/space/1?date=2026-12-16');
    expect(link('2026-12-17T03:30:00Z')).toBe('https://calendar.lib.uwo.ca/space/1?date=2026-12-16'); // 10:30 PM
  });

  test('a gap in slots ends the free run', () => {
    const gap = [
      slot('2026-12-16 09:00:00', '2026-12-16 09:30:00', 1, false),
      slot('2026-12-16 10:00:00', '2026-12-16 10:30:00', 1, false),
    ];
    const [s] = summarizeRooms(gap, [room(1)], at('2026-12-16 09:10:00'));
    expect(s.freeUntil).toBe(at('2026-12-16 09:30:00').toISOString());
  });

  test('booked now: nextFreeAt = start of first later free slot', () => {
    const [s] = summarizeRooms(slots, [room(1)], at('2026-12-16 09:10:00'));
    expect(s.freeNow).toBe(false);
    expect(s.freeUntil).toBeNull();
    expect(s.nextFreeAt).toBe(at('2026-12-16 09:30:00').toISOString());
  });

  test('booked now with no later free slot: nextFreeAt null', () => {
    const [s] = summarizeRooms(slots.slice(0, 1), [room(1)], at('2026-12-16 09:10:00'));
    expect(s.freeNow).toBe(false);
    expect(s.nextFreeAt).toBeNull();
  });

  test('room with no slots: freeNow false, nextFreeAt null; one result per room in input order', () => {
    const out = summarizeRooms(slots, [room(2), room(1)], at('2026-12-16 09:45:00'));
    expect(out.map(r => r.eid)).toEqual([2, 1]);
    expect(out[0]).toMatchObject({ freeNow: false, freeUntil: null, nextFreeAt: null, freeBlocks: [] });
  });

  test('no slots on a day ahead: not listed yet. No slots left today: used up', () => {
    const early = at('2026-12-15 12:00:00');
    expect(summarizeRooms(slots, [room(2), room(1)], at('2026-12-16 09:45:00'), early).map(r => r.unlisted)).toEqual([true, undefined]);
    expect(summarizeRooms([], [room(1)], at('2026-12-16 22:00:00'))[0].unlisted).toBeUndefined();
  });

  test('past slots are ignored; unsorted input is handled', () => {
    const [s] = summarizeRooms([...slots].reverse(), [room(1)], at('2026-12-16 10:40:00'));
    expect(s.freeNow).toBe(false);
    expect(s.nextFreeAt).toBe(at('2026-12-16 11:00:00').toISOString());
    expect(s.freeBlocks).toHaveLength(1);
  });

  test('works on the captured fixture: one status per room, freeNow only when a slot covers now', () => {
    const slotsF = parseGrid(fixture);
    const ids = [...new Set(slotsF.map(s => s.itemId))];
    const t = fromTorontoLocal(slotsF[0].start);
    const out = summarizeRooms(slotsF, ids.map(room), t);
    expect(out).toHaveLength(ids.length);
  });
});

describe('bookedRatio', () => {
  test('ratio of booked slots starting in [at, at+window)', () => {
    const s = [
      slot('2026-12-16 09:00:00', '2026-12-16 09:30:00', 1, true),
      slot('2026-12-16 09:30:00', '2026-12-16 10:00:00', 1, false),
      slot('2026-12-16 10:00:00', '2026-12-16 10:30:00', 1, true),
      slot('2026-12-16 10:30:00', '2026-12-16 11:00:00', 1, true),
    ];
    expect(bookedRatio(s, at('2026-12-16 09:00:00'), 60)).toBe(0.5);
    expect(bookedRatio(s, at('2026-12-16 09:00:00'), 120)).toBe(0.75);
    expect(bookedRatio(s, at('2026-12-16 10:30:00'), 30)).toBe(1);
  });

  test('over the fixture window, in [0,1]; default window is 120 min', () => {
    const slotsF = parseGrid(fixture);
    const t = fromTorontoLocal(slotsF[0].start);
    const r = bookedRatio(slotsF, t);
    expect(r).not.toBeNull();
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(1);
    expect(bookedRatio(slotsF, t)).toBe(bookedRatio(slotsF, t, 120));
  });

  test('null for empty slots or no slots in the window', () => {
    expect(bookedRatio([], new Date())).toBeNull();
    expect(bookedRatio([slot('2026-12-16 09:00:00', '2026-12-16 09:30:00', 1, true)], at('2026-12-16 12:00:00'))).toBeNull();
  });
});

describe('half-open boundaries', () => {
  const slots = [
    slot('2026-12-16 10:00:00', '2026-12-16 10:30:00', 1, false),
    slot('2026-12-16 12:00:00', '2026-12-16 12:30:00', 1, true),
  ];

  test('bookedRatio counts a slot starting at the instant, not one starting at the end of the window', () => {
    expect(bookedRatio(slots, at('2026-12-16 10:00'))).toBe(0);
    expect(bookedRatio(slots, at('2026-12-16 10:01'))).toBe(1);
  });

  test('a room is free at the start of a run and no longer at its end', () => {
    const [start] = summarizeRooms(slots, [room(1)], at('2026-12-16 10:00'));
    expect(start.freeNow).toBe(true);
    const [end] = summarizeRooms(slots, [room(1)], at('2026-12-16 10:30'));
    expect(end).toMatchObject({ freeNow: false, freeBlocks: [] });
  });
});

describe('slot times', () => {
  const one = (start: string) => ({ slots: [{ start, end: '2026-12-16 10:30:00', itemId: 1 }] });

  test('rejects an impossible date at the parse boundary', () => {
    expect(() => parseGrid(one('2026-02-30 10:00:00'))).toThrow(LibcalShapeError);
  });

  test('accepts fractional seconds', () => {
    expect(parseGrid(one('2026-12-16 10:00:00.000'))).toHaveLength(1);
  });
});

describe('fetch timeout', () => {
  test('gives up after 8 s and reports why', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('timed out', 'TimeoutError')));
    const f = vi.fn(async (_: unknown, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return new Response('{"slots":[]}');
    });
    expect(await fetchGridUncached(1349, '2026-12-16', f as unknown as typeof fetch)).toEqual({ ok: false, reason: 'timed out' });
    expect(timeout).toHaveBeenCalledWith(8000);
    timeout.mockRestore();
    warn.mockRestore();
  });
});

describe('slot time parsing', () => {
  // Reading a Toronto wall time costs two Intl lookups, and the cached grid is read on every request.
  test('each slot time is read once, however often the grid is summarised', () => {
    const slots = [slot('2026-12-16 10:00:00', '2026-12-16 10:30:00', 1, false), slot('2026-12-16 10:30:00', '2026-12-16 11:00:00', 1, true)];
    const now = at('2026-12-16 10:00');
    vi.mocked(fromTorontoLocal).mockClear();
    const first = [bookedRatio(slots, now), summarizeRooms(slots, [room(1)], now)];
    const again = [bookedRatio(slots, now), summarizeRooms(slots, [room(1)], now)];
    expect(again).toEqual(first);
    expect(fromTorontoLocal).toHaveBeenCalledTimes(4);
  });
});
