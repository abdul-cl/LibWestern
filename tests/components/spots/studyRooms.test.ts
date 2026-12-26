import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { RoomRow } from '@/components/spots/places';
import StudyRooms from '@/components/spots/StudyRooms';

const row = (id: string, over: Partial<RoomRow> = {}): RoomRow => ({ id, name: id, seats: '6 seats', status: 'Free', hours: 'Until 3 PM', bookUrl: `https://x.test/${id}`, ...over });
const html = (rows: RoomRow[], known = true) => renderToStaticMarkup(createElement(StudyRooms, { name: 'Weldon', rooms: { rows, count: '', known } }));
const cells = (markup: string) => [...markup.matchAll(/<tr role="row">(.*?)<\/tr>/g)].map(([, r]) => [...r.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(([, c]) => c.replace(/<[^>]+>/g, '')));

describe('StudyRooms', () => {
  test('a row per room, with Book now while it has something to book', () => {
    const markup = html([row('A'), row('B', { status: 'Booked', hours: 'Rest of the day', bookUrl: undefined })]);
    expect(cells(markup)).toEqual([
      ['Room', 'Status', 'When', 'Seats', 'Booking'],
      ['A', 'Free', 'Until 3 PM', '6 seats', 'Book now'],
      ['B', 'Booked', 'Rest of the day', '6 seats', ''],
    ]);
    expect(markup).toContain('href="https://x.test/A"');
    expect(markup).toContain('aria-label="Book now, A"');
  });

  test('who a room is for, when not everyone may book it', () =>
    expect(cells(html([row('Family Room', { onlyFor: 'people with children' })]))[1][0]).toBe('Family Room Only for people with children'));

  test('without live bookings, just the rooms and the booking page', () => {
    const markup = html([row('A', { status: 'Unknown', hours: '', bookUrl: undefined })], false);
    expect(cells(markup)).toEqual([['Room', 'Seats'], ['A', '6 seats']]);
    expect(markup).toContain('Book a room on the Western Libraries site');
  });
});
