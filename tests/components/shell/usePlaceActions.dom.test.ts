// @vitest-environment jsdom
import '../../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, test } from 'vitest';
import { usePopupState } from '@/components/popup/usePopupState';
import { usePlaceActions } from '@/components/shell/usePlaceActions';

/** The actions as MapApp wires them to the popup. */
function useActions(phone: boolean) {
  const [popup, send] = usePopupState();
  const browser = useRef(null);
  const openId = popup.mode === 'closed' ? null : popup.id;
  const pinnedId = popup.mode === 'pinned' ? openId : null;
  return { ...usePlaceActions({ phone, popup, openId, pinnedId, browser, send }), pinnedId, send };
}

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
