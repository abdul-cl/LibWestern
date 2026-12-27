import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { PlaceList } from '@/components/mobile/PlaceList';
import { GENERIC_ERROR } from '@/lib/map/spotsState';
import type { PlaceRow } from '@/lib/mobile/places';

const row = (id: string, name: string): PlaceRow => ({ id, name, hours: 'Open now', label: 'Tight', percent: 30, spoken: name, words: [name.toLowerCase()] });
const rows = [row('weldon', 'Weldon'), row('taylor', 'Taylor'), row('talbot', 'Talbot')];
const props = { at: null, loading: false, error: null, query: '', onPick: () => {} };
const announced = (query: string) => {
  const html = renderToStaticMarkup(createElement(PlaceList, { ...props, rows, query }));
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

describe('without any rows', () => {
  const says = (over: { loading?: boolean; error?: string | null }) =>
    /<p class="psheet__empty[^>]*>([^<]*)</.exec(renderToStaticMarkup(createElement(PlaceList, { ...props, ...over, rows: [] })))![1];

  test('says that they are coming, or that it keeps trying', () => {
    expect(says({ loading: true })).toBe('Loading seat estimates');
    expect(says({})).toBe('No seat estimates yet');
    expect(says({ error: GENERIC_ERROR })).toBe('Trying again every minute');
  });

  test('but not for a time that will never have them: the header says to pick another', () => {
    expect(says({ error: 'Pick a time from yesterday to 30 days ahead' })).toBe('');
  });
});

describe('what a row says', () => {
  const words = (over: Partial<PlaceRow>) => {
    const rows = [{ ...row('weldon', 'Weldon'), ...over }];
    const html = renderToStaticMarkup(createElement(PlaceList, { ...props, rows }));
    return /<button[^>]*class="prow"[^>]*>(.*?)<\/button>/.exec(html)![1].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  };

  test('hours, chance and status', () => {
    expect(words({})).toBe('|Weldon|Open now|30%|Tight|');
  });

  test('closed only once, in the hours', () => {
    expect(words({ hours: 'Probably closed, opens 5 PM', label: 'Closed', percent: null })).toBe('|Weldon|Probably closed, opens 5 PM|');
  });

  test('who it is for, when that is not everyone', () => {
    expect(words({ label: 'Unknown', percent: null, keptFor: { who: 'Law students' } })).toBe('|Weldon|Only for Law students|');
  });

  test('that there is no estimate, rather than just "Unknown"', () => {
    expect(words({ hours: 'Hours unknown', label: 'Unknown', percent: null })).toBe('|Weldon|Hours unknown|No estimate|');
  });
});
