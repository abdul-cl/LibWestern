import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import BestTimeSection from '@/components/panel/BestTimeSection';
import { createFloorFocus } from '@/components/floor/focus';
import FloorsSection from '@/components/panel/FloorsSection';
import RoomsSection from '@/components/panel/RoomsSection';
import SpotInfoSection from '@/components/panel/SpotInfoSection';
import TryInsteadSection from '@/components/panel/TryInsteadSection';
import WhySection from '@/components/panel/WhySection';
import PlaceSections from '@/components/place/PlaceSections';
import type { RoomStatus } from '@/lib/libcal/grid';
import { type BuildingSummary, groupByBuilding } from '@/lib/map/buildings';
import { type Lazy, useLazy } from '@/lib/map/useLazy';
import type { Recommendation } from '@/lib/recommend';
import type { SpotView } from '@/lib/service';
import type { Estimate, Label, Spot } from '@/lib/types';

vi.mock('@/lib/map/useLazy', () => ({ useLazy: vi.fn() }));

const NOW = '2026-12-16T15:37:00Z'; // Wed 10:37 AM in Toronto

const answer = (res: Partial<Lazy<unknown>>) => vi.mocked(useLazy).mockReturnValue(res as Lazy<never>);
const asked = () => vi.mocked(useLazy).mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
  vi.mocked(useLazy).mockClear();
  answer({ status: 'idle' });
});
afterEach(() => vi.useRealTimers());

/** What a reader sees: the markup as words. */
const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const read = (el: ReactElement) => words(renderToStaticMarkup(el));

const LABELS: [number, Label][] = [[70, 'Lots of space'], [40, 'Some space'], [15, 'Tight'], [0, 'Very unlikely']];
const estimate = (percent: number | null, over: Partial<Estimate> = {}): Estimate => ({
  status: percent === null ? 'closed' : 'open',
  percent,
  label: percent === null ? 'Closed' : (LABELS.find(([min]) => percent >= min)?.[1] ?? 'Unknown'),
  confidence: 'low',
  why: [],
  ...over,
});

const weldon = { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' };
function view(id: string, spot: Partial<Spot>, e: Estimate, over: Partial<SpotView> = {}): SpotView {
  return {
    spot: { id, name: id, buildingId: 'weldon', floor: 'Main', kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'big-library', confidence: 'low', coords: { lat: 43, lng: -81 }, ...spot },
    building: weldon,
    estimate: e,
    hoursConfidence: 'high',
    ...over,
  };
}

const rooms = { free: 9, total: 3, liveAvailable: true };
const ground = view('weldon-ground', { name: 'Weldon Ground Floor', floor: 'Ground', level: 0, tip: 'Talking is fine along the main path.' }, estimate(24), { rooms });
const fourth = view('weldon-4', { name: 'Weldon 4th Floor', floor: '4th', level: 4 }, estimate(98, { confidence: 'medium', why: ['Exam season', '38% of rooms here are booked'] }), { rooms });
const bookable = view('room-1', { name: 'Weldon Study Room 240', kind: 'bookable-room', libcal: { lid: 1349, eid: 1 } }, estimate(100));
const summaryOf = (...views: SpotView[]): BuildingSummary => groupByBuilding(views).get('weldon')!;
const summary = summaryOf(ground, fourth, bookable);

describe('Floors', () => {
  test('top floor first: name and figure, or a word where there is none', () => {
    expect(read(createElement(FloorsSection, { summary }))).toBe('Floors 4th 98% Ground 24%');
    expect(read(createElement(FloorsSection, { summary: summaryOf({ ...ground, estimate: estimate(null) }, fourth) }))).toBe('Floors 4th 98% Ground Closed');
  });
  test('as doors to their plans they say in full what they are, and what is behind them', () => {
    const doors = { focus: createFloorFocus(), open: () => {} };
    const html = (s: BuildingSummary) => renderToStaticMarkup(createElement(FloorsSection, { summary: s, doors }));
    expect(html(summary)).toContain('aria-label="4th floor, 98% Lots of space"');
    expect(html(summary)).toContain('Pick a floor to see where a seat is likely.');
    const shut = [{ ...ground, estimate: estimate(null) }, { ...fourth, estimate: estimate(null) }];
    const kept = { ...bookable, spot: { ...bookable.spot, kind: 'informal' as const, floor: '5th', level: 5, onlyFor: 'Law students', access: { programs: ['law' as const] } } };
    for (const views of [shut, [...shut, kept]]) expect(html(summaryOf(...views))).toContain('Pick a floor to see where the seats are.');
  });
  test('a closed library says it once, not once per floor', () => {
    const shut = summaryOf({ ...ground, estimate: estimate(null) }, { ...fourth, estimate: estimate(null) });
    expect(read(createElement(FloorsSection, { summary: shut }))).toBe('Floors All 2 floors are closed.');
  });
});

describe('Study rooms', () => {
  const room = (eid: number, name: string, capacity: number, start: string, end: string): RoomStatus => ({
    eid, lid: 1349, name, capacity, freeNow: false, freeUntil: null, nextFreeAt: null, freeBlocks: start ? [{ start, end }] : [], bookUrl: `https://x.test/${eid}`,
  });
  const list = [
    room(1, 'Study Room 240', 6, '2026-12-16T17:00:00Z', '2026-12-16T19:00:00Z'),
    room(2, 'Weldon Study Room 245C', 10, '2026-12-16T13:00:00Z', '2026-12-16T20:00:00Z'),
    room(3, 'Study Room M2', 4, '', ''),
  ];
  const NOT_OPEN = "Western hasn't opened room bookings for this day yet. It does that about two weeks ahead.";
  const ready = (liveAvailable = true) => answer({ status: 'ready', data: { rooms: list, liveAvailable } });
  const section = (at: string | null = null) => createElement(RoomsSection, { summary, at });

  test('free rooms, then those free later, then a count of the rest', () => {
    ready();
    expect(read(section())).toBe(
      'Study rooms 1 of 3 free Study Room 245C 10 seats free until 3 PM Book now Study Room 240 6 seats free from noon Book now 1 more is booked for the rest of the day.',
    );
    expect(renderToStaticMarkup(section())).toContain('href="https://x.test/2" target="_blank" rel="noreferrer" aria-label="Book now, Study Room 245C"');
    expect(asked()[0]).toContain('/api/rooms?lid=1349&date=2026-12-16');
  });

  test('a room that only some people may book says who', () => {
    ready();
    const family = { ...bookable, spot: { ...bookable.spot, onlyFor: 'people with children' } };
    expect(read(createElement(RoomsSection, { summary: summaryOf(ground, family), at: null }))).toContain('Study Room 240 6 seats, only for people with children free from noon');
  });

  test('rooms nothing is known of do not count', () => {
    const [first, second, third] = list;
    const family = { ...bookable, spot: { ...bookable.spot, onlyFor: 'people with children' } };
    answer({ status: 'ready', data: { rooms: [first, second, { ...third, unlisted: true as const }], liveAvailable: true } });
    expect(read(section())).toContain('Study rooms 1 of 2 free Study Room 245C');
    answer({ status: 'ready', data: { rooms: [first, { ...second, freeBlocks: [], unlisted: true as const }], liveAvailable: true } });
    expect(read(createElement(RoomsSection, { summary: summaryOf(ground, family), at: null }))).toContain('Study rooms 3 rooms Study Room 240');
  });

  test('a picked time is what counts, in the title and in the list', () => {
    ready();
    expect(read(section('2026-12-16T13:00'))).toContain('Study rooms 2 of 3 free at 1 PM');
    expect(read(section('2026-12-16T15:30'))).toBe('Study rooms 0 of 3 free at 3:30 PM No rooms are free for the rest of the day.');
  });

  test('a minute is enough to change what is free', () => {
    ready();
    vi.setSystemTime(new Date('2026-12-16T19:59:59Z'));
    expect(read(section())).toContain('1 of 3 free');
    vi.setSystemTime(new Date('2026-12-16T20:00:00Z'));
    expect(read(section())).toContain('0 of 3 free');
  });

  test('while loading it shows no count, not the last time’s', () => {
    answer({ status: 'loading' });
    expect(read(section())).toBe('Study rooms Loading study rooms');
  });

  test('a failure is one plain sentence with a way to try again', () => {
    answer({ status: 'error', message: 'It took too long.', retry: () => {} });
    expect(read(section())).toBe("Study rooms 3 rooms Couldn't load study rooms. It took too long. Try again");
  });

  test('times nobody can know are never asked for', () => {
    expect(read(section('2026-12-16T09:00'))).toBe("Study rooms 3 rooms Past room times aren't listed.");
    expect(read(section('2027-01-04T09:00'))).toBe(`Study rooms 3 rooms ${NOT_OPEN}`);
    expect(asked().every(u => u === null)).toBe(true);
  });

  test('a day the booking site has nothing for is not open for booking yet, not booked', () => {
    answer({ status: 'ready', data: { rooms: list.map(r => ({ ...r, freeBlocks: [], unlisted: true as const })), liveAvailable: true } });
    expect(read(section('2026-12-29T13:00'))).toBe(`Study rooms 3 rooms ${NOT_OPEN}`);
  });

  test('nothing to book because the library is closed, whatever else is open in the building', () => {
    const none = (over: Partial<RoomStatus>) => answer({ status: 'ready', data: { rooms: list.map(r => ({ ...r, freeBlocks: [], ...over })), liveAvailable: true } });
    const at = (when: string | null, room: Partial<Estimate>) => read(createElement(RoomsSection, { summary: summaryOf(ground, { ...bookable, estimate: estimate(null, room) }), at: when }));
    none({ unlisted: true });
    expect(at('2026-12-29T13:00', {})).toBe('Study rooms 3 rooms The library is closed, so there are no rooms to book.');
    // Before it opens that morning, the day itself is not open for booking yet.
    expect(at('2026-12-29T07:00', { opensAt: '2026-12-29T14:00:00Z' })).toBe(`Study rooms 3 rooms ${NOT_OPEN}`);
    expect(at('2026-12-29T23:30', { opensAt: '2026-12-30T14:00:00Z' })).toContain('The library is closed, so');
    // Today a room without times is not known to be unlisted.
    none({});
    expect(at(null, { opensAt: '2026-12-17T14:00:00Z' })).toContain('The library is closed, so');
    expect(at(null, { status: 'open', percent: 0 })).toContain('No rooms are free for the rest of the day.');
  });

  test('the booking calendar being down leads to the booking page', () => {
    ready(false);
    expect(read(section())).toBe("Study rooms 3 rooms Live room times aren't available right now. Book a room on the Western Libraries site");
  });

  test('nothing for a place without bookable rooms', () => expect(read(createElement(RoomsSection, { summary: summaryOf(ground), at: null }))).toBe(''));
});

describe('Best time', () => {
  const percents = [40, 45, 90, 95, 92, 60];
  const forecast = percents.map((percent, i) => ({ at: new Date(Date.parse(NOW) + i * 1_800_000).toISOString(), percent, label: estimate(percent).label }));
  const section = (at: string | null = null) => createElement(BestTimeSection, { summary, at });

  test('one line, a bar per half hour, and the day in words', () => {
    answer({ status: 'ready', data: forecast });
    const html = renderToStaticMarkup(section());
    expect(words(html)).toBe('Best time today Quietest 11:30 AM to 1 PM noon');
    expect(html.match(/strip__bar/g)).toHaveLength(6);
    expect(html).toContain('role="img" aria-label="Some space 10:30 to 11:30 AM, lots of space 11:30 AM to 1 PM, some space 1 to 1:30 PM"');
    expect(html).toContain('class="strip__best" style="grid-column:3 / 6"');
  });

  test('names the day looked at, and asks for nothing until it is opened', () => {
    expect(read(section('2026-12-17T10:00'))).toBe('Best time tomorrow');
    expect(asked()).toEqual([null]);
  });

  test('closed: the line alone, with no empty chart', () => {
    answer({ status: 'ready', data: [{ at: NOW, percent: null, label: 'Closed' }] });
    expect(renderToStaticMarkup(section())).not.toContain('strip');
    expect(read(section())).toBe('Best time today Closed for the rest of the day');
  });

  test('a failure in its own words', () => {
    answer({ status: 'error', message: 'Check your connection.', retry: () => {} });
    expect(read(section())).toBe("Best time today Couldn't load the forecast. Check your connection. Try again");
  });
});

describe('What this is based on', () => {
  test('the reasons and trust behind the headline figure, not the entrance floor’s', () => {
    expect(read(createElement(WhySection, { summary }))).toBe(
      'What this is based on Exam season 38% of rooms here are booked Fair estimate, not a headcount. It goes by the hour, the weekday and the time of term.',
    );
  });
  test('closed: its hours, or why it is shut, and no talk of estimates', () => {
    const shut = (e: Estimate) => read(createElement(WhySection, { summary: summaryOf({ ...ground, estimate: e }) }));
    expect(shut(estimate(null))).toBe('What this is based on Its posted opening hours');
    expect(shut(estimate(null, { why: ['Renovation'] }))).toBe('What this is based on Renovation');
  });
});

describe('Try instead', () => {
  const rec = (spotId: string, buildingId: string, over: Partial<Recommendation> = {}): Recommendation => ({
    spotId, name: spotId, buildingId, score: 1, walkMinutes: 6, reasons: ['lots of space', 'quiet'], ...over,
  });
  const section = (props: Partial<Parameters<typeof TryInsteadSection>[0]> = {}) => createElement(TryInsteadSection, { summary, at: null, ...props });

  test('the place, the walk and why', () => {
    answer({ status: 'ready', data: [rec('t3', 'taylor', { name: 'Taylor Stacks 3' })] });
    expect(read(section())).toBe('Try instead Taylor Stacks 3 6 min walk Lots of space, quiet');
  });

  test('those that are recommended, best first', () => {
    answer({ status: 'ready', data: [rec('a', 'taylor'), rec('b', 'ucc'), rec('c', 'law')] });
    const html = renderToStaticMarkup(section());
    expect([...html.matchAll(/rec__name">([^<]+)</g)].map(m => m[1])).toEqual(['a', 'b', 'c']);
  });

  test('a spot the map draws inside another building opens that one', () => {
    const seen: string[] = [];
    answer({ status: 'ready', data: [rec('business-main', 'business', { name: 'Business Library Main', walkMinutes: null })] });
    const html = renderToStaticMarkup(section({ onPick: () => {}, canPick: id => seen.push(id) > 0 }));
    expect(seen).toEqual(['ivey']);
    expect(html).toContain('<button type="button" class="rec rec__btn" aria-label="Business Library Main, Lots of space, quiet">');
  });

  test('a place off the map stays plain text', () => {
    answer({ status: 'ready', data: [rec('x', 'nowhere')] });
    expect(renderToStaticMarkup(section({ onPick: () => {}, canPick: () => false }))).not.toContain('rec__btn');
  });

  test('a packed place already has its alternatives, so nothing is fetched', () => {
    const packed = summaryOf({ ...ground, alternatives: [rec('u', 'ucc', { name: 'UCC 3rd Floor' })] });
    expect(read(section({ summary: packed }))).toContain('UCC 3rd Floor 6 min walk');
    expect(asked()).toEqual([null]);
  });

  test('nowhere to send anyone', () => {
    answer({ status: 'ready', data: [] });
    expect(read(section())).toBe('Try instead Nowhere else has much space at this time.');
  });
});

describe('Good to know', () => {
  test('each spot in plain sentences', () => {
    expect(read(createElement(SpotInfoSection, { summary: summaryOf(ground, bookable) }))).toBe(
      'Good to know Ground Floor Talking is fine along the main path. Quiet, about 110 seats.',
    );
  });
});

describe('PlaceSections', () => {
  test('the floors, then the titles in order, all closed, with no tags, dots or shouting', () => {
    const html = renderToStaticMarkup(createElement(PlaceSections, { summary, at: null }));
    expect(html.indexOf('Floors')).toBeLessThan(html.indexOf('Study rooms'));
    expect([...html.matchAll(/psec__btn"[^>]*><span>([^<]+)</g)].map(m => m[1])).toEqual([
      'Study rooms', 'Best time today', 'Try instead', 'Good to know', 'What this is based on',
    ]);
    expect(html).not.toContain('·');
    expect(html).not.toContain('aria-expanded="true"');
  });
});
