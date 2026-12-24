import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { PlaceList } from '@/components/mobile/PlaceList';
import type { PlaceRow } from '@/lib/mobile/places';

const row = (id: string, name: string): PlaceRow => ({ id, name, hours: 'Open now', label: 'Tight', percent: 30, spoken: name, words: [name.toLowerCase()] });
const rows = [row('weldon', 'Weldon'), row('taylor', 'Taylor'), row('talbot', 'Talbot')];
const announced = (query: string) => {
  const html = renderToStaticMarkup(createElement(PlaceList, { rows, at: null, loading: false, query, onPick: () => {} }));
  return /<p class="sr-only" role="status">([^<]*)<\/p>/.exec(html)?.[1];
};

describe('what a screen reader hears while searching', () => {
  test('nothing until something is typed, from a region that is already there', () => {
    expect(announced('')).toBe('');
    expect(announced('  ')).toBe('');
  });

  test('how many study spots are left', () => {
    expect(announced('ta')).toBe('2 study spots match');
    expect(announced('wel')).toBe('1 study spot matches');
    expect(announced('zzz')).toBe('No study spots match');
  });
});
