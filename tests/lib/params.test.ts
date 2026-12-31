import { describe, expect, test } from 'vitest';
import { parseAt, parseRoomsQuery, recommendQuerySchema } from '@/lib/api/params';

const now = new Date('2026-12-16T15:30:00Z');

describe('parseAt', () => {
  test('defaults to now', () => expect(parseAt(null, now)).toEqual({ ok: true, at: now }));
  test('accepts an offset instant within 1 day back', () => {
    expect(parseAt('2026-12-15T10:00:00-05:00', now).ok).toBe(true);
  });
  test('rejects more than 1 day back', () => expect(parseAt('2026-12-14T00:00:00Z', now).ok).toBe(false));
  test('rejects more than 30 days ahead', () => expect(parseAt('2027-01-20T00:00:00Z', now).ok).toBe(false));
  test('rejects garbage', () => expect(parseAt('not-a-date', now).ok).toBe(false));
  test('no offset means Toronto wall time', () => {
    const r = parseAt('2026-12-16T10:30', now);
    expect(r).toEqual({ ok: true, at: new Date('2026-12-16T15:30:00.000Z') });
  });
  test('Z means an instant', () => {
    expect(parseAt('2026-12-16T10:30:00Z', now)).toEqual({ ok: true, at: new Date('2026-12-16T10:30:00Z') });
  });
  test.each(['12-16-2026', 'Dec-16-2026', '2026-12-16', '2026-12-16 10:30', '2026-12-16T10'])('rejects non-ISO %s', raw => {
    expect(parseAt(raw, now).ok).toBe(false);
  });
  test('malformed wall time is not ok', () => expect(parseAt('2026-12-16 25', now).ok).toBe(false));
});

describe('recommendQuerySchema', () => {
  const parse = (o: Record<string, string>) => recommendQuerySchema.safeParse(o);
  test('spot id from', () => {
    expect(parse({ from: 'weldon-2' })).toMatchObject({ success: true, data: { fromSpotId: 'weldon-2' } });
  });
  test('coordinate from', () => {
    expect(parse({ from: '43.0,-81.27' })).toMatchObject({ success: true, data: { from: { lat: 43, lng: -81.27 } } });
  });
  test('coerces numbers and booleans', () => {
    const r = parse({ group: '4', limit: '7', outlets: 'true', food: '0', noLibraries: '1', elsewhere: 'true', noise: 'quiet' });
    expect(r).toMatchObject({
      success: true,
      data: { group: 4, limit: 7, outlets: true, food: false, noLibraries: true, elsewhere: true, noise: 'quiet' },
    });
  });
  test.each<Record<string, string>>([
    { group: 'abc' },
    { limit: 'NaN' },
    { noise: 'loud' },
    { outlets: 'yes' },
    { from: '95,0' },
    { group: '0' },
  ])(
    'rejects %o',
    o => expect(parse(o).success).toBe(false),
  );
});

describe('who a recommendation is for', () => {
  const parse = (text: string) => recommendQuerySchema.safeParse({ for: text });
  test('programs, and whether they are a graduate student', () => {
    expect(parse('law,graduate').data?.me).toEqual({ programs: new Set(['law']), graduate: true });
    expect(recommendQuerySchema.parse({})).not.toHaveProperty('me');
  });
  test('a word that means nothing is an error that lists those that do', () => {
    const r = parse('law,wizardry');
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(/^wizardry is not one of .*law.*graduate$/);
  });
});

describe('parseRoomsQuery', () => {
  const q = (s: string) => parseRoomsQuery(new URLSearchParams(s), now);
  test('defaults date to today', () => {
    expect(q('lid=1349')).toEqual({ ok: true, value: { lid: 1349, dateISO: '2026-12-16' } });
  });
  test('rejects unknown lid, past dates, and dates > 14 days ahead', () => {
    expect(q('lid=1').ok).toBe(false);
    expect(q('lid=1349&date=2026-12-15').ok).toBe(false);
    expect(q('lid=1349&date=2026-12-31').ok).toBe(false);
    expect(q('lid=1349&date=2026-12-30').ok).toBe(true);
    expect(q('lid=1349&date=2026-02-31').ok).toBe(false);
  });
});

describe('parseAt edge cases', () => {
  test.each(['2026-12-16T10:30:00.123', '2026-12-16T10:30:00.123456Z', '2026-12-16T10:30:00.5-05:00'])(
    'accepts fractional seconds: %s',
    raw => expect(parseAt(raw, now).ok).toBe(true),
  );
  test.each(['2026-12-32T10:00', '2027-01-00T10:00Z', '2026-12-32T10:00:00-05:00'])('rejects impossible date %s', raw => {
    expect(parseAt(raw, now).ok).toBe(false);
  });
  test('rejects 30 February even when it is inside the allowed range', () => {
    const feb = new Date('2027-02-20T15:00:00Z');
    expect(parseAt('2027-02-30T10:00:00Z', feb).ok).toBe(false);
    expect(parseAt('2027-02-30T10:00', feb).ok).toBe(false);
  });
});
