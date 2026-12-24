'use client';

import { useSyncExternalStore } from 'react';

const MINUTE_MS = 60_000;

interface Page {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/** Runs `run` as each clock minute begins while the page is visible, and when it comes back into view. Returns a stop. */
export function onEachMinute(run: () => void, page: Page): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    timer = setTimeout(
      () => {
        run();
        wait();
      },
      MINUTE_MS - (Date.now() % MINUTE_MS),
    );
  };
  const onChange = () => {
    clearTimeout(timer);
    if (page.hidden) return;
    run();
    wait();
  };
  if (!page.hidden) wait();
  page.addEventListener('visibilitychange', onChange);
  return () => {
    clearTimeout(timer);
    page.removeEventListener('visibilitychange', onChange);
  };
}

const subscribe = (notify: () => void) => onEachMinute(notify, document);
const thisMinute = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

/** The start of the current clock minute (ms). It moves on by itself while the page is visible. */
export function useMinute(): number {
  return useSyncExternalStore(subscribe, thisMinute, thisMinute);
}
