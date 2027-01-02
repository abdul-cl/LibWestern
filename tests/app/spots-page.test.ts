import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import Page, { metadata } from '@/app/spots/page';
import { BUILDINGS } from '@/data/buildings';
import { SPOTS } from '@/data/spots';
import type { GridResult, GridSlot } from '@/lib/libcal/grid';
import type { HoursMap } from '@/lib/libcal/hours';
import { type Deps, getRooms, getSpotsView } from '@/lib/service';
import type { DayHours } from '@/lib/types';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }), usePathname: () => '/spots' }));
/** What the browser sent that this person studies. */
let study: string | undefined;
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (name: string) => (name === 'study' && study !== undefined ? { name, value: study } : undefined) }) }));
vi.mock('@/lib/service', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/service')>();
  return { ...real, getSpotsView: vi.fn(real.getSpotsView), getRooms: vi.fn(real.getRooms) };
});

const now = new Date('2026-12-16T20:00:00Z'); // Wed 3 PM Toronto

function hoursMap(h: DayHours): HoursMap {
  const days = new Map(Array.from({ length: 21 }, (_, i) => [`2026-12-${10 + i}`, h] as const));
  return new Map(BUILDINGS.flatMap(b => (b.hours.source === 'libcal' ? [[b.hours.lid, days] as const] : [])));
}

/** A library's rooms, free from 14:00 to 20:00 apart from those booked until 16:00. */
function grid(lid: number, dateISO: string, booked: (eid: number) => boolean): GridResult {
  const clock = (m: number) => `${dateISO} ${m / 60 < 10 ? '0' : ''}${Math.floor(m / 60)}:${m % 60 === 0 ? '00' : '30'}:00`;
  const slots: GridSlot[] = [];
  for (const { libcal } of SPOTS) {
    if (libcal?.lid !== lid) continue;
    for (let m = 14 * 60; m < 20 * 60; m += 30) {
      slots.push({ start: clock(m), end: clock(m + 30), itemId: libcal.eid, booked: booked(libcal.eid) && m < 16 * 60 });
    }
  }
  return { ok: true, slots };
}

const deps: Deps = {
  fetchGrid: async (lid, dateISO) => grid(lid, dateISO, eid => eid % 2 === 1),
  fetchHours: async () => hoursMap([{ from: '08:00', to: '23:00' }]),
  now: () => now,
};

async function serve(over: Partial<Deps> = {}) {
  const real = await vi.importActual<typeof import('@/lib/service')>('@/lib/service');
  const all = { ...deps, ...over };
  vi.mocked(getSpotsView).mockImplementation(at => real.getSpotsView(at, all));
  vi.mocked(getRooms).mockImplementation((lid, dateISO) => real.getRooms(lid, dateISO, all));
}

async function render(query: { at?: string | string[] } = {}): Promise<string> {
  return renderToStaticMarkup(await Page({ searchParams: Promise.resolve(query) }));
}

/** The words a reader sees, tags and hidden parts included as plain text. */
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

beforeEach(async () => {
  study = undefined;
  vi.useFakeTimers({ now, toFake: ['Date'] });
  await serve();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('/spots', () => {
  test('says what it is, what the numbers mean, when they are for, and whose site it is', async () => {
    const html = await render();
    const text = textOf(html);
    expect(html).toMatch(/<h1[^>]*>Every study spot<\/h1>/);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>\s*All spots/);
    expect(text).toContain('Each percentage is an estimate of how likely you are to find a seat, not a count of empty chairs.');
    expect(text).toContain('Seat chances right now, Wed, Dec 16 at 3 PM');
    expect(text).toContain("LibWestern is a student project and isn't affiliated with Western University.");
  });

  test("credits the map's data in the words its licences ask for", async () => {
    expect(textOf(await render())).toContain('© OpenStreetMap contributors . Contains information licensed under the Open Government Licence – Ontario.');
  });

  test("shared links and the tab keep the layout's site name and image", () => {
    expect(metadata.title).toBe('Every study spot');
    expect(metadata).not.toHaveProperty('openGraph');
  });

  test('has one section per building, each named by its heading', async () => {
    const html = await render();
    const buildings = new Set(SPOTS.map(s => s.buildingId));
    const labelled = [...html.matchAll(/<section[^>]*id="([^"]+)"[^>]*aria-labelledby="([^"]+)"/g)];
    expect(new Set(labelled.map(m => m[1]))).toEqual(buildings);
    expect(labelled).toHaveLength(buildings.size);
    for (const [, , heading] of labelled) expect(html).toContain(`id="${heading}"`);
  });

  test('every table has a caption and scoped headers, and stays a table when rows become grids', async () => {
    const html = await render();
    const tables = html.match(/<table[\s\S]*?<\/table>/g) ?? [];
    expect(tables.length).toBeGreaterThan(20);
    for (const t of tables) {
      expect(t).toMatch(/<caption[^>]*>[^<]+<\/caption>/);
      for (const th of t.match(/<th\b[^>]*>/g) ?? []) expect(th).toMatch(/scope="(col|row)"/);
      expect(t).toMatch(/<table[^>]*role="table"/);
      expect(t.match(/<tr\b/g)).toHaveLength((t.match(/role="row"/g) ?? []).length);
    }
    expect(new Set(tables.map(t => /<caption[^>]*>([^<]+)</.exec(t)?.[1])).size).toBe(tables.length);
  });

  test('every floor keeps its own estimate and reason, also where they are only shown once', async () => {
    const rows = (await render()).match(/<tr[^>]*class="is-same"[\s\S]*?<\/tr>/g) ?? [];
    expect(rows.length).toBeGreaterThan(5);
    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => textOf(m[1]));
      expect(cells).toHaveLength(3);
      expect(cells[1]).toMatch(/estimate$/);
      expect(cells[2]).not.toBe('');
    }
  });

  test('seats kept for some students say for whom, and give their chance only to those students', async () => {
    const row = async () => textOf(/<tr[^>]*>(?:(?!<\/tr>).)*Reading Room 1051.*?<\/tr>/.exec(await render())![0]);
    const others = await row();
    expect(others).toContain('Only for Social Science undergraduates');
    expect(others).not.toMatch(/%|estimate/);
    study = 'social-science';
    expect(await row()).toMatch(/Only for Social Science undergraduates \d+%/);
    study = 'social-science,graduate';
    expect(await row()).toBe(others);
    study = 'nonsense<b>';
    expect(await row()).toBe(others);
  });

  test('ids are unique', async () => {
    const ids = [...(await render()).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('study rooms are folded away with free or booked and the times', async () => {
    const html = await render();
    const groups = html.match(/<details[\s\S]*?<\/details>/g) ?? [];
    expect(groups).toHaveLength(3);
    for (const g of groups) expect(g).not.toMatch(/<details[^>]*\sopen/);
    const text = textOf(groups.join(' '));
    expect(text).toMatch(/Study rooms \d+ of \d+ free/);
    expect(text).toContain('Free Until 8 PM');
    expect(text).toContain('Booked Free at 4 PM');
  });

  test("in the evening, room times still come from the campus day, not tomorrow's UTC date", async () => {
    const evening = new Date('2026-12-17T00:15:00Z'); // Wed 7:15 PM Toronto
    vi.setSystemTime(evening);
    await serve({ now: () => evening });
    const text = textOf(await render());
    expect(vi.mocked(getRooms).mock.calls.map(([, dateISO]) => dateISO)).toEqual(['2026-12-16', '2026-12-16', '2026-12-16']);
    expect(text).toContain('Free Until 8 PM');
  });

  test('without live bookings the rooms are listed and the gap is explained', async () => {
    await serve({ fetchGrid: async () => ({ ok: false, reason: 'HTTP 500 from calendar.lib.uwo.ca' }) });
    const text = textOf(await render());
    expect(text).toMatch(/Study rooms \d+ rooms/);
    expect(text).toContain("Live bookings aren't available for this time.");
    expect(text).not.toMatch(/HTTP 500|Booked|Unknown/);
    expect(getRooms).not.toHaveBeenCalled();
  });

  test.each([
    ['now', {}],
    ['a closed hour', { at: '2026-12-17T03:00' }],
    ['a day with no feeds', { at: '2027-01-10T12:00' }],
  ])('shows no raw values, dots or dashes (%s)', async (_name, query) => {
    const text = textOf(await render(query)).replace('Open Government Licence – Ontario', ''); // its real name
    expect(text).not.toMatch(/library-floor|bookable-room|informal\b|unknown-hours|\b(low|medium|high)\b|undefined|null|NaN/);
    expect(text).not.toMatch(/[·—–]/);
    expect(text).not.toMatch(/debug|data check|eyeball|Toronto/i);
  });

  test('says so when nothing is open', async () => {
    expect(textOf(await render({ at: '2026-12-27T03:00' }))).toContain('Nothing looks open at this time. Pick another time to see seat chances.');
    expect(textOf(await render())).not.toContain('Nothing looks open');
  });

  describe('the time', () => {
    test('?at= is read as campus time', async () => {
      const text = textOf(await render({ at: '2026-12-18T10:30' }));
      expect(vi.mocked(getSpotsView).mock.calls[0][0].toISOString()).toBe('2026-12-18T15:30:00.000Z');
      expect(text).toContain('Seat chances for Fri, Dec 18 at 10:30 AM');
      expect(text).toContain('Fri 10:30 AM'); // the chip in the top bar
    });

    test('works without JavaScript: a plain GET form, a Show button and a Now link', async () => {
      const html = await render({ at: '2026-12-18T10:30' });
      const form = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? '';
      expect(form).toMatch(/<form[^>]*action="\/spots"/);
      expect(form).toMatch(/<form[^>]*method="get"/);
      const id = /<label[^>]*for="([^"]+)"/.exec(form)?.[1];
      const input = /<input[^>]*>/.exec(form)?.[0] ?? '';
      expect(input).toContain(`id="${id}"`);
      expect(input).toContain('type="datetime-local"');
      expect(input).toContain('name="at"');
      expect(input).toContain('value="2026-12-18T10:30"');
      expect(input).toContain('min="2026-12-15T00:00"');
      expect(input).toContain('max="2027-01-15T15:00"');
      expect(form).toMatch(/<button[^>]*type="submit"[^>]*>Show<\/button>/);
      expect(form).toMatch(/<a[^>]*href="\/spots"[^>]*>Now<\/a>/);
    });

    test.each(['soon', '2020-01-01T10:00', '<script>alert(1)</script>'])('a time it cannot show falls back to now and says so (%s)', async at => {
      const html = await render({ at });
      const text = textOf(html);
      expect(vi.mocked(getSpotsView).mock.calls[0][0]).toEqual(now);
      expect(text).toContain("That time is out of range, so this shows right now. Pick a time from yesterday to 30 days ahead.");
      expect(text).toContain('Seat chances right now');
      expect(html).not.toContain(at);
    });

    test('an empty or repeated ?at= is no trouble', async () => {
      expect(textOf(await render({ at: '' }))).not.toContain('out of range');
      expect(textOf(await render({ at: ['2026-12-18T10:30', 'x'] }))).toContain('Fri, Dec 18');
    });
  });

  test.each([
    ['throws', 1, () => vi.mocked(getSpotsView).mockRejectedValue(new Error('ECONNREFUSED 10.0.0.1'))],
    ['has nothing', 0, () => vi.mocked(getSpotsView).mockResolvedValue([])],
  ])('survives a service that %s, with a plain message', async (_how, logs, fail) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    fail();
    const html = await render({ at: '2026-12-18T10:30' });
    const text = textOf(html);
    expect(text).toContain('Every study spot');
    expect(text).toContain("Seat estimates aren't loading right now.");
    expect(html).toContain('href="/spots?at=2026-12-18T10%3A30"');
    expect(text).not.toContain('ECONNREFUSED');
    expect(html).not.toContain('<section');
    expect(logged).toHaveBeenCalledTimes(logs);
  });

  test('losing only the room times keeps the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getRooms).mockRejectedValue(new Error('boom'));
    const text = textOf(await render());
    expect(text).toMatch(/Study rooms \d+ of \d+ free/);
    expect(text).not.toContain("aren't loading");
  });
});
