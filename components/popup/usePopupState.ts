'use client';

import { useEffect, useState } from 'react';
import { POPUP_CLOSED, type PopupEvent, type PopupState, popupStep } from '@/lib/map/popup';

interface PopupMachine {
  send(e: PopupEvent): void;
  /** Drops the pending timer. The machine can still be used afterwards. */
  stop(): void;
}

/**
 * Runs popupStep (lib/map/popup) with the one timer it may ask for: a step that cancels timers drops the pending one,
 * and a new schedule replaces it. `onChange` hears of every new state.
 */
export function createPopupMachine(onChange: (state: PopupState) => void): PopupMachine {
  let state = POPUP_CLOSED;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(timer);
  const send = (e: PopupEvent) => {
    const step = popupStep(state, e);
    if (step.cancelTimers || step.schedule) stop();
    if (step.schedule) {
      const { kind, id, ms } = step.schedule;
      timer = setTimeout(() => send({ type: 'timer', kind, id }), ms);
    }
    if (step.state === state) return;
    state = step.state;
    onChange(state);
  };
  return { send, stop };
}

/** The popup's state, and the stable `send` that moves it on. */
export function usePopupState(): [PopupState, (e: PopupEvent) => void] {
  const [state, setState] = useState(POPUP_CLOSED);
  const [machine] = useState(() => createPopupMachine(setState));
  useEffect(() => machine.stop, [machine]);
  return [state, machine.send];
}
