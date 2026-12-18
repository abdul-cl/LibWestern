'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { POPUP_CLOSED, type PopupEvent, type PopupState, popupStep } from '@/lib/map/popup';

/**
 * The popup's state, driven by lib/map/popup's popupStep, with the one timer it may ask for: a step that cancels
 * timers drops the pending one, and a new schedule replaces it. Returns the state and the stable `send`.
 */
export function usePopupState(): [PopupState, (e: PopupEvent) => void] {
  const [state, setState] = useState(POPUP_CLOSED);
  // The machine runs here, not in a state updater, because steps start and stop timers.
  const current = useRef(POPUP_CLOSED);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback(function send(e: PopupEvent) {
    const step = popupStep(current.current, e);
    if ((step.cancelTimers || step.schedule) && timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (step.schedule) {
      const { kind, id, ms } = step.schedule;
      timer.current = setTimeout(() => {
        timer.current = null;
        send({ type: 'timer', kind, id });
      }, ms);
    }
    if (step.state !== current.current) {
      current.current = step.state;
      setState(step.state);
    }
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  return [state, send];
}
