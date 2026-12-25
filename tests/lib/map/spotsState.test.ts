import { describe, expect, test } from 'vitest';
import { httpErrorMessage, initialSpotsState, presentSpots, spotsReducer } from '@/lib/map/spotsState';
import type { SpotView } from '@/lib/service';

const view = (id: string) => ({ spot: { id } }) as unknown as SpotView;
const A = [view('a')];
const B = [view('b')];

describe('spotsReducer', () => {
  test('first load: loading, nothing to show', () => {
    const s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    expect(presentSpots(s, null)).toEqual({ views: [], viewsAt: null, loading: true, error: null, stale: false });
  });
  test('a success settles the data', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(presentSpots(s, null)).toEqual({ views: A, viewsAt: null, loading: false, error: null, stale: false });
  });
  test('a refresh failure for the same at keeps the last good views', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: null }); // poll
    expect(presentSpots(s, null).loading).toBe(false);
    s = spotsReducer(s, { type: 'failure', at: null, message: 'Live data unavailable' });
    expect(presentSpots(s, null)).toEqual({ views: A, viewsAt: null, loading: false, error: 'Live data unavailable', stale: false });
    s = spotsReducer(s, { type: 'success', at: null, views: B });
    expect(presentSpots(s, null)).toEqual({ views: B, viewsAt: null, loading: false, error: null, stale: false });
  });
  test('a new at keeps the old views, marked stale and loading, until its own arrive', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: '2026-12-18T10:00' });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: A, viewsAt: null, loading: true, error: null, stale: true });
    s = spotsReducer(s, { type: 'success', at: '2026-12-18T10:00', views: B });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: B, viewsAt: '2026-12-18T10:00', loading: false, error: null, stale: false });
  });
  test('a new at that fails clears the old views rather than mislabel them', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: '2030-01-01T10:00' });
    s = spotsReducer(s, { type: 'failure', at: '2030-01-01T10:00', message: 'nope' });
    expect(presentSpots(s, '2030-01-01T10:00')).toEqual({ views: [], viewsAt: '2030-01-01T10:00', loading: false, error: 'nope', stale: false });
  });
  test('going back to the time the views belong to needs no stale mark', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    s = spotsReducer(s, { type: 'request', at: '2026-12-18T10:00' });
    s = spotsReducer(s, { type: 'request', at: null });
    expect(presentSpots(s, null)).toEqual({ views: A, viewsAt: null, loading: false, error: null, stale: false });
  });
  test('an unchanged answer keeps the same state and views', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(spotsReducer(s, { type: 'success', at: null, views: [view('a')] })).toBe(s);
    const failed = spotsReducer(s, { type: 'failure', at: null, message: 'x' });
    expect(spotsReducer(failed, { type: 'failure', at: null, message: 'x' })).toBe(failed);
    expect(spotsReducer(failed, { type: 'success', at: null, views: [view('a')] }).views).toBe(s.views);
  });
  test('responses for an old at are ignored', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'request', at: '2026-12-18T10:00' });
    const after = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(after).toBe(s);
    expect(spotsReducer(s, { type: 'failure', at: null, message: 'x' })).toBe(s);
  });
  test('before the request effect runs, a changed at is already loading and stale', () => {
    let s = spotsReducer(initialSpotsState, { type: 'request', at: null });
    s = spotsReducer(s, { type: 'success', at: null, views: A });
    expect(presentSpots(s, '2026-12-18T10:00')).toEqual({ views: A, viewsAt: null, loading: true, error: null, stale: true });
  });
});

describe('httpErrorMessage', () => {
  test('an out-of-range time says what to pick', () =>
    expect(httpErrorMessage(400, { error: 'at must be from yesterday to 30 days ahead' })).toBe('Pick a time from yesterday to 30 days ahead'));
  test('anything else is the plain load message', () => {
    for (const [status, body] of [[500, { error: 'boom' }], [400, null], [400, { error: 'invalid at: x' }], [400, { error: 3 }]] as const)
      expect(httpErrorMessage(status, body)).toBe("Couldn't load seat estimates");
  });
});
