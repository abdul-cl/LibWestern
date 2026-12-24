import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createPopupMachine } from '@/components/popup/usePopupState';
import { POPUP_CLOSED, POPUP_TIMING, type PopupState } from '@/lib/map/popup';

const { openMs, switchMs, closeMs } = POPUP_TIMING;

/** A machine with everything it has reported. */
function machine() {
  const seen: PopupState[] = [];
  const { send, stop } = createPopupMachine(s => seen.push(s));
  const last = () => seen.at(-1) ?? POPUP_CLOSED;
  return {
    seen,
    send,
    stop,
    last,
    /** What it shows: "closed", or the mode and the building. */
    shows: () => (last().mode === 'closed' ? 'closed' : `${last().mode} ${last().id}`),
    enter: (id: string) => send({ type: 'enterBuilding', id }),
    leave: () => send({ type: 'leaveBuilding' }),
  };
}

/** One with a preview of Weldon open and the pointer still on it. */
function previewing() {
  const m = machine();
  m.enter('weldon');
  vi.advanceTimersByTime(openMs);
  expect(m.shows()).toBe('preview weldon');
  return m;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('opening a preview', () => {
  test('after the pointer has rested on a building for 120 ms, not before', () => {
    const m = machine();
    m.enter('weldon');
    vi.advanceTimersByTime(openMs - 1);
    expect(m.shows()).toBe('closed');
    vi.advanceTimersByTime(1);
    expect(m.shows()).toBe('preview weldon');
  });

  test('a pointer only passing over opens nothing', () => {
    const m = machine();
    m.enter('weldon');
    vi.advanceTimersByTime(openMs - 20);
    m.leave();
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('closed');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('moving on to a neighbour starts the wait again', () => {
    const m = machine();
    m.enter('weldon');
    vi.advanceTimersByTime(openMs - 20);
    m.enter('taylor');
    vi.advanceTimersByTime(openMs - 1);
    expect(m.shows()).toBe('closed');
    vi.advanceTimersByTime(1);
    expect(m.shows()).toBe('preview taylor');
  });
});

describe('leaving a preview', () => {
  test('it closes 250 ms after the pointer has left the building', () => {
    const m = previewing();
    m.leave();
    vi.advanceTimersByTime(closeMs - 1);
    expect(m.shows()).toBe('preview weldon');
    vi.advanceTimersByTime(1);
    expect(m.shows()).toBe('closed');
  });

  test('reaching the popup in time keeps it, and leaving that closes it', () => {
    const m = previewing();
    m.leave();
    vi.advanceTimersByTime(closeMs - 50);
    m.send({ type: 'enterPopup' });
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('preview weldon');
    m.send({ type: 'leavePopup' });
    vi.advanceTimersByTime(closeMs);
    expect(m.shows()).toBe('closed');
  });

  test('crossing another building on the way to the popup does not switch it', () => {
    const m = previewing();
    m.enter('taylor');
    vi.advanceTimersByTime(switchMs - 20);
    m.leave();
    m.send({ type: 'enterPopup' });
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('preview weldon');
  });

  test('resting on another building for 300 ms does', () => {
    const m = previewing();
    m.enter('taylor');
    vi.advanceTimersByTime(switchMs - 1);
    expect(m.shows()).toBe('preview weldon');
    vi.advanceTimersByTime(1);
    expect(m.shows()).toBe('preview taylor');
  });
});

describe('pinning', () => {
  test('opens at once, and the wait it overtook changes nothing', () => {
    const m = machine();
    m.enter('weldon');
    m.send({ type: 'pin', id: 'weldon' });
    expect(m.shows()).toBe('pinned weldon');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('stops a close that was on its way, and the pointer then comes and goes freely', () => {
    const m = previewing();
    m.leave();
    vi.advanceTimersByTime(closeMs - 1);
    m.send({ type: 'pin', id: 'weldon' });
    m.enter('taylor');
    vi.advanceTimersByTime(5000);
    m.leave();
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('pinned weldon');
  });

  test('closing is immediate, and the building still under the pointer does not reopen', () => {
    const m = previewing();
    m.send({ type: 'pin', id: 'weldon' });
    m.send({ type: 'close' });
    expect(m.shows()).toBe('closed');
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('closed');
  });
});

describe('what it reports and leaves behind', () => {
  test('one timer at most, whatever the pointer does', () => {
    const m = previewing();
    for (const id of ['taylor', 'ucc', 'weldon', 'taylor']) {
      m.enter(id);
      m.leave();
      expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
    }
  });

  test('an event that changes nothing is not reported', () => {
    const m = previewing();
    m.send({ type: 'pin', id: 'weldon' });
    const reports = m.seen.length;
    m.send({ type: 'pin', id: 'weldon' });
    m.enter('weldon');
    expect(m.seen).toHaveLength(reports);
  });

  test('stopping drops the pending timer, and it still works afterwards (React runs effects twice in development)', () => {
    const m = machine();
    m.enter('weldon');
    m.stop();
    vi.advanceTimersByTime(5000);
    expect(m.shows()).toBe('closed');
    m.leave();
    m.enter('weldon');
    vi.advanceTimersByTime(openMs);
    expect(m.shows()).toBe('preview weldon');
  });
});
