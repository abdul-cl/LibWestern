import { describe, expect, test } from 'vitest';
import { spotsUrl } from '@/lib/map/useSpots';

describe('spotsUrl', () => {
  test('no at', () => expect(spotsUrl(null)).toBe('/api/spots'));
  test('encodes at', () => expect(spotsUrl('2026-12-17T10:00')).toBe('/api/spots?at=2026-12-17T10%3A00'));
});
