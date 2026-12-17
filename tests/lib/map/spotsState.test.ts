import { describe, expect, test } from 'vitest';
import { httpErrorMessage, initialSpotsState, presentSpots, spotsReducer } from '@/lib/map/spotsState';
import type { SpotView } from '@/lib/service';

const view = (id: string) => ({ spot: { id } }) as unknown as SpotView;
const A = [view('a')];
const B = [view('b')];

describe('spotsReducer', () => {
  test('first load: loading, nothing to show', () => {
    const s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    expect(presentSpots(s, null)).toEqual({ views: [], loading: true, error: null });
  });
  test('a success settles the data', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(presentSpots(s, null)).toEqual({ views: A, loading: false, error: null });
  });
  test('a refresh failure for the same at keeps the last good views', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: null }); // poll
    expect(presentSpots(s, null).loading).toBe(false);
    s = spotsReducer(s, { type: 'failure', at: null, message: 'Live data unavailable' });
    expect(presentSpots(s, null)).toEqual({ views: A, loading: false, error: 'Live data unavailable' });
    s = spotsReducer(s, { type: 'success', at: null, views: B });
    expect(presentSpots(s, null)).toEqual({ views: B, loading: false, error: null });
  });
  test('a new at hides the old views while loading, then replaces them', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: '2026-12-18T10:00' });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: [], loading: true, error: null });
    s = spotsReducer(s, { type: 'success', at: '2026-12-18T10:00', views: B });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: B, loading: false, error: null });
  });
  test('a new at that fails shows no views and the error', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: '2030-01-01T10:00' });
    s = spotsReducer(s, { type: 'failure', at: '2030-01-01T10:00', message: 'at must be from yesterday to 30 days ahead' });
    expect(presentSpots(s, '2030-01-01T10:00')).toEqual({ views: [], loading: false, error: 'at must be from yesterday to 30 days ahead' });
  });
  test('responses for an old at are ignored', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'request', at: '2026-12-18T10:00' });
    const after = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(after).toBe(s);
    expect(spotsReducer(s, { type: 'failure', at: null, message: 'x' })).toBe(s);
  });
  test('before the request effect runs, a changed at is already loading with no views', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: [], loading: true, error: null });
  });
});

describe('httpErrorMessage', () => {
  test('a 400 with an error message surfaces it', () =>
    expect(httpErrorMessage(400, { error: 'at must be from yesterday to 30 days ahead' })).toBe('at must be from yesterday to 30 days ahead'));
  test('anything else is the generic message', () => {
    expect(httpErrorMessage(500, { error: 'boom' })).toBe('Live data unavailable');
    expect(httpErrorMessage(400, null)).toBe('Live data unavailable');
    expect(httpErrorMessage(400, { error: 3 })).toBe('Live data unavailable');
  });
});
