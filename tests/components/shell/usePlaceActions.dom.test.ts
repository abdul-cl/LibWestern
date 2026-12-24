// @vitest-environment jsdom
import '../../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import type { PhoneSheetHandle, SheetMark } from '@/components/mobile/PhoneSheet';
import { usePopupState } from '@/components/popup/usePopupState';
import { usePlaceActions } from '@/components/shell/usePlaceActions';
import { type SheetState, sheetStops } from '@/lib/mobile/layout';

/** The actions as MapApp wires them to the popup. */
function useActions(phone: boolean) {
  const [popup, send] = usePopupState();
  const browser = useRef(null);
  const openId = popup.mode === 'closed' ? null : popup.id;
  const pinnedId = popup.mode === 'pinned' ? openId : null;
  return { ...usePlaceActions({ phone, popup, openId, pinnedId, browser, send }), pinnedId, send };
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
    mark: vi.fn(() => (result.current.pinnedId === null ? { ...list, stop: at } : { stop: at, top: 1 })),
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

describe('the camera glide a popup waits for', () => {
  test('is over once the popup is closed: opening the same building again has nothing to wait for', () => {
    const { result } = renderHook(() => useActions(false));
    act(() => result.current.onGoTo('weldon', false));
    expect(result.current.glideTo).toBe(0.5);
    act(() => result.current.closePlace());
    act(() => result.current.send({ type: 'pin', id: 'weldon' }));
    expect(result.current.pinnedId).toBe('weldon');
    expect(result.current.glideTo).toBeNull();
  });
});
