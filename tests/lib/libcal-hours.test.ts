import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import fixture from '../fixtures/libcal-hours.json';
import { __resetCache } from '@/lib/cache';
import { fetchLibcalHours, fetchLibcalHoursCached, libcalLookup, parseLibcalHours } from '@/lib/libcal/hours';

const doc = (status: string, hours?: { from: string; to: string }[]) => ({
  locations: [
    {
      lid: 1,
      name: 'X',
      weeks: [{ Monday: { date: '2026-12-14', times: { status, ...(hours ? { hours } : {}) } } }],
    },
  ],
});

describe('parseLibcalHours', () => {
  const m = parseLibcalHours(fixture);

  test('Weldon Monday 8am-1am', () => {
    expect(m.get(3003)?.get('2026-12-14')).toEqual([{ from: '08:00', to: '01:00' }]);
  });

  test('Taylor "12am" close is midnight', () => {
    expect(m.get(3000)?.get('2026-12-14')).toEqual([{ from: '09:00', to: '00:00' }]);
  });

  test('closed days are null', () => {
    expect(m.get(2996)?.get('2026-12-14')).toBeNull();
  });

  test('covers both weeks', () => {
    expect(m.get(3003)?.get('2026-12-21')).toBeDefined();
  });

  test('24hours is all day', () => {
    expect(m.get(9001)?.get('2026-12-14')).toEqual([{ from: '00:00', to: '24:00' }]);
  });

  test('text and unseen statuses are unknown', () => {
    expect(m.get(9002)?.get('2026-12-14')).toBe('unknown');
    expect(parseLibcalHours(doc('ByApp')).get(1)?.get('2026-12-14')).toBe('unknown');
    expect(parseLibcalHours(doc('not-set')).get(1)?.get('2026-12-14')).toBe('unknown');
  });

  test('converts 12pm, 12am, 4:30pm, 1am', () => {
    const r = parseLibcalHours(
      doc('open', [
        { from: '12pm', to: '4:30pm' },
        { from: '12am', to: '1am' },
      ]),
    );
    expect(r.get(1)?.get('2026-12-14')).toEqual([
      { from: '12:00', to: '16:30' },
      { from: '00:00', to: '01:00' },
    ]);
  });

  test('an unparseable time string makes only that day unknown', () => {
    const d = doc('open', [{ from: 'sunrise', to: '5pm' }]);
    expect(parseLibcalHours(d).get(1)?.get('2026-12-14')).toBe('unknown');
  });

  test('open with no hours is unknown', () => {
    expect(parseLibcalHours(doc('open')).get(1)?.get('2026-12-14')).toBe('unknown');
  });

  test.each([null, 'x', 42, [], {}, { locations: 'nope' }, { locations: [{ lid: 'a', weeks: [] }] }])(
    'structurally invalid input throws: %j',
    input => {
      expect(() => parseLibcalHours(input)).toThrow();
    },
  );
});

describe('libcalLookup', () => {
  const m = parseLibcalHours(fixture);
  test('returns hours for known lid/date', () => {
    expect(libcalLookup(m, 3003)('2026-12-14')).toEqual([{ from: '08:00', to: '01:00' }]);
  });
  test('a closed day is null, not unknown', () => {
    expect(libcalLookup(m, 2996)('2026-12-14')).toBeNull(); // Education is closed all week in the capture
    expect(libcalLookup(m, 2996)('2020-01-01')).toBe('unknown');
  });
  test('missing lid, missing date, or null map is unknown', () => {
    expect(libcalLookup(m, 1)('2026-12-14')).toBe('unknown');
    expect(libcalLookup(m, 3003)('2020-01-01')).toBe('unknown');
    expect(libcalLookup(null, 3003)('2026-12-14')).toBe('unknown');
  });
});

describe('fetchLibcalHours', () => {
  const ok = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  test('parses a 200 JSON response and sends the polite headers', async () => {
    const f = ok(JSON.stringify(fixture));
    const r = await fetchLibcalHours(f as unknown as typeof fetch);
    expect(r?.get(3003)?.get('2026-12-14')).toEqual([{ from: '08:00', to: '01:00' }]);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('api_hours_grid.php');
    // On a Saturday this week has one day left, and the farthest time that can be picked is 30 days on.
    expect((Number(new URL(String(url)).searchParams.get('weeks')) - 1) * 7).toBeGreaterThanOrEqual(30);
    const h = new Headers(init.headers);
    expect(h.get('User-Agent')).toBe('LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)');
    expect(h.get('Referer')).toBe('https://calendar.lib.uwo.ca/allspaces');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(warn).not.toHaveBeenCalled();
  });

  test('null on 500, with one warning naming the reason', async () => {
    expect(await fetchLibcalHours(ok('boom', 500) as unknown as typeof fetch)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('HTTP 500');
  });

  test('null on HTML body', async () => {
    expect(await fetchLibcalHours(ok('<html>maintenance</html>') as unknown as typeof fetch)).toBeNull();
  });

  test('null on structurally invalid JSON', async () => {
    expect(await fetchLibcalHours(ok('{"locations":5}') as unknown as typeof fetch)).toBeNull();
  });

  test('null on network error', async () => {
    const f = vi.fn(async () => {
      throw new Error('down');
    });
    expect(await fetchLibcalHours(f as unknown as typeof fetch)).toBeNull();
  });
});

describe('fetchLibcalHoursCached', () => {
  test('caches a success; a failure is retried only after the short ttl', async () => {
    __resetCache();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('boom', { status: 500 }));
    expect(await fetchLibcalHoursCached()).toBeNull();
    expect(await fetchLibcalHoursCached()).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    warn.mockRestore();
    __resetCache();
  });
});

describe('malformed days', () => {
  const good = { date: '2026-12-15', times: { status: 'closed' } };
  const feed = (days: Record<string, unknown>) => ({ locations: [{ lid: 1, weeks: [days] }] });
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  test.each([
    ['no times', { date: '2026-12-14' }],
    ['not an object', 'oops'],
    ['numeric date', { date: 5, times: { status: 'closed' } }],
  ])('a day with %s is skipped and the rest are kept', (_, bad) => {
    const m = parseLibcalHours(feed({ Monday: bad, Tuesday: good }));
    expect(m.get(1)?.get('2026-12-15')).toBeNull();
    expect(libcalLookup(m, 1)('2026-12-14')).toBe('unknown');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test('a feed whose every day is malformed is a failure, not an empty success', () => {
    expect(() => parseLibcalHours(feed({ Monday: { date: '2026-12-14' } }))).toThrow();
  });
});

describe('fetch timeout', () => {
  test('gives up after 8 s and returns null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('timed out', 'TimeoutError')));
    const f = vi.fn(async (_: unknown, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return new Response('{}');
    });
    expect(await fetchLibcalHours(f as unknown as typeof fetch)).toBeNull();
    expect(timeout).toHaveBeenCalledWith(8000);
    expect(String(warn.mock.calls[0][0])).toContain('timed out');
    timeout.mockRestore();
    warn.mockRestore();
  });
});
