// @vitest-environment jsdom
import '../../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GLIDE_QUIET_MS, useGliding } from '@/components/popup/useGliding';
import { createAnchorStore } from '@/lib/map/anchors';

const FRAME = 16;

/** A pinned building's popup on a map that can be moved. */
function map() {
  const anchors = createAnchorStore();
  const put = (y: number) => {
    anchors.setAnchor('weldon', { x: 500, y, onScreen: true, behind: false });
    anchors.flush();
  };
  put(400);
  const { result, rerender } = renderHook(({ away, glideTo }: { away: boolean; glideTo: number | null }) => useGliding(anchors, 'weldon', glideTo, away), { initialProps: { away: false, glideTo: null } });
  const pass = (ms: number, y?: number) => act(() => {
    vi.advanceTimersByTime(ms);
    if (y !== undefined) put(y);
  });
  return { waits: () => result.current, away: (away: boolean) => rerender({ away, glideTo: null }), pass };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('a popup while one of its floors is open', () => {
  test('is out of the way for as long as that takes', () => {
    const m = map();
    expect(m.waits()).toBe(false);
    m.away(true);
    expect(m.waits()).toBe(true);
    m.pass(5000);
    expect(m.waits()).toBe(true);
  });

  test('is back when the camera is, not before', () => {
    const m = map();
    m.away(true);
    m.pass(1000, -900);
    m.away(false);
    expect(m.waits()).toBe(true);
    let y = -900;
    for (let i = 0; i < 20; i++) m.pass(FRAME, (y += (400 - y) * 0.1));
    expect(m.waits()).toBe(true);
    for (let i = 0; i < 40; i++) m.pass(FRAME, (y += (400 - y) * 0.1));
    expect(m.waits()).toBe(false);
  });

  test('is back at once when the camera never left', () => {
    const m = map();
    m.away(true);
    m.away(false);
    expect(m.waits()).toBe(true);
    m.pass(GLIDE_QUIET_MS + 3 * FRAME);
    expect(m.waits()).toBe(false);
  });
});
