// @vitest-environment jsdom
import '../../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import type { PhoneSheetHandle, SheetMark } from '@/components/mobile/PhoneSheet';
import { usePlaceActions } from '@/components/shell/usePlaceActions';
import { createAnchorStore } from '@/lib/map/anchors';
import { type SheetState, sheetStops } from '@/lib/mobile/layout';

const anchors = createAnchorStore();

function useActions(phone: boolean) {
  const browser = useRef(null);
  return usePlaceActions({ phone, anchors, browser });
}

/** The phone's actions, with a sheet that has the list at `list`. */
function onPhone(list: SheetMark) {
  const { result } = renderHook(() => useActions(true));
  let at: SheetState = list.stop;
  const sheet = {
    snapTo: (to: SheetState) => void (at = to),
    state: () => at,
    stops: () => sheetStops(760),
    scrollToTop: () => {},
    mark: vi.fn(() => (result.current.openId === null ? { ...list, stop: at } : { stop: at, top: 1 })),
    returnTo: vi.fn((mark: SheetMark) => void (at = mark.stop)),
  } satisfies PhoneSheetHandle;
  result.current.sheet.current = sheet;
  return { ...sheet, act: (what: (a: ReturnType<typeof useActions>) => void) => act(() => what(result.current)) };
}

describe('closing a place on a phone', () => {
  const scrolled: SheetMark = { stop: 'full', top: 700 };

  test('brings the list back as it was when the first place was opened', () => {
    const phone = onPhone(scrolled);
    phone.act(a => a.choosePlace('weldon'));
    expect(phone.state()).toBe('half');
    phone.act(a => a.choosePlace('taylor'));
    phone.act(a => a.closePlace());
    expect(phone.returnTo.mock.calls).toEqual([[scrolled]]);

    phone.act(a => a.closePlace());
    expect(phone.returnTo).toHaveBeenCalledTimes(1);
  });

  test('by a tap on the map, never raises the sheet over it', () => {
    const phone = onPhone(scrolled);
    phone.act(a => a.choosePlace('weldon'));
    phone.act(a => a.onSelect(null, true));
    expect(phone.returnTo).not.toHaveBeenCalled();

    // The next one starts afresh.
    phone.snapTo('peek');
    phone.act(a => a.onSelect('weldon', true));
    expect(phone.state()).toBe('half');
    phone.act(a => a.onSelect(null, true));
    expect(phone.state()).toBe('peek');
  });
});

describe('the wordmark on a phone', () => {
  test('closes the place and leaves the sheet as it was when the page opened, wherever the list had been', () => {
    const phone = onPhone({ stop: 'full', top: 700 });
    phone.act(a => a.choosePlace('weldon'));
    phone.snapTo('full');
    phone.act(a => a.goHome());
    phone.act(a => expect(a.openId).toBeNull());
    expect(phone.returnTo).not.toHaveBeenCalled();
    expect(phone.state()).toBe('half');
  });
});

describe('a building clicked with a mouse', () => {
  /** Where the map takes Weldon, clicked `y` px down a map this tall, too narrow for the popup beside it unless said otherwise. */
  function click(height: number, y: number, how: 'onSelect' | 'onGoTo' = 'onSelect', { width = 800, touch = false } = {}): number | null {
    anchors.setAnchor('weldon', { x: 500, y, behind: false });
    const { result } = renderHook(() => useActions(false));
    const area = document.createElement('div');
    vi.spyOn(area, 'clientHeight', 'get').mockReturnValue(height);
    vi.spyOn(area, 'clientWidth', 'get').mockReturnValue(width);
    result.current.mapArea.current = area;
    act(() => result.current[how]('weldon', touch));
    expect(result.current.openId).toBe('weldon');
    return result.current.glideTo;
  }

  test('stays where it is on a map with room for the popup beside it, however it was opened', () => {
    for (const y of [40, 290, 560]) {
      expect(click(590, y, 'onSelect', { width: 1280 })).toBeNull();
      expect(click(590, y, 'onSelect', { width: 1280, touch: true })).toBeNull();
    }
    expect(click(590, 0, 'onGoTo', { width: 1280, touch: true })).toBe(0.5);
  });

  test('on a narrow one it stays while its popup has room above or below it', () => {
    expect([click(800, 400), click(590, 200), click(590, 420)]).toEqual([null, null, null]);
  });

  test('makes way for its popup on a short window, once', () => {
    expect(click(590, 290)).toBe(0.68);
    expect(click(400, 200)).toBe(0.68);
    expect(click(400, 272)).toBeNull();
  });

  test('a tap brings it low on a narrow map', () => {
    expect(click(1000, 500, 'onSelect', { touch: true })).toBe(0.68);
    expect(click(1000, 0, 'onGoTo', { touch: true })).toBe(0.68);
  });

  test('comes in lower from the edge of the map when that is short', () => {
    expect(click(800, 0, 'onGoTo')).toBe(0.5);
    expect(click(590, 0, 'onGoTo')).toBe(0.68);
  });
});

describe('the camera glide a popup waits for', () => {
  test('is over once the popup is closed: opening the same building again has nothing to wait for', () => {
    const { result } = renderHook(() => useActions(false));
    act(() => result.current.onGoTo('weldon', false));
    expect(result.current.glideTo).toBe(0.5);
    act(() => result.current.closePlace());
    act(() => result.current.holdPlace('weldon'));
    expect(result.current.openId).toBe('weldon');
    expect(result.current.glideTo).toBeNull();
  });
});

describe('the pointer on a building', () => {
  test('is known, and opens nothing', () => {
    const { result } = renderHook(() => useActions(false));
    act(() => result.current.onHover('weldon'));
    expect([result.current.hoveredId, result.current.openId]).toEqual(['weldon', null]);
    act(() => result.current.onHover(null));
    expect(result.current.hoveredId).toBeNull();
  });

  test('leaves the open one open', () => {
    const { result } = renderHook(() => useActions(false));
    act(() => result.current.onSelect('weldon', false));
    act(() => result.current.onHover('taylor'));
    expect([result.current.hoveredId, result.current.openId]).toEqual(['taylor', 'weldon']);
  });

  test('means nothing on a phone, where none could leave', () => {
    const { result } = renderHook(() => useActions(true));
    act(() => result.current.onHover('weldon'));
    expect(result.current.hoveredId).toBeNull();
  });
});
