import { describe, expect, test } from 'vitest';
import { isCampusData, parseSpotsBody } from '@/lib/map/validate';

describe('parseSpotsBody', () => {
  test('valid', () => expect(parseSpotsBody({ at: 'x', spots: [] })).toEqual([]));
  test('missing spots', () => expect(parseSpotsBody({ at: 'x' })).toBeNull());
  test('non-array spots', () => expect(parseSpotsBody({ spots: {} })).toBeNull());
  test('non-object', () => {
    expect(parseSpotsBody(null)).toBeNull();
    expect(parseSpotsBody('x')).toBeNull();
  });
});

describe('isCampusData', () => {
  test('valid', () => expect(isCampusData({ buildings: [], bounds: {} })).toBe(true));
  test('buildings not array', () => expect(isCampusData({ buildings: {}, bounds: {} })).toBe(false));
  test('bounds missing/null', () => {
    expect(isCampusData({ buildings: [] })).toBe(false);
    expect(isCampusData({ buildings: [], bounds: null })).toBe(false);
  });
  test('non-object', () => expect(isCampusData(null)).toBe(false));
});
