'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { ME_COOKIE, type Me, meText, readMe } from '@/lib/access';

// What someone said they study is kept in a cookie, not in the browser's own storage, so that the All spots page can come
// from the server with their places in it.

const YEAR_S = 365 * 24 * 3600;

/** As it is now: read from the cookie, then whatever is said on this page, also where cookies are turned off. */
let said: string | null = null;
/** What the cookie had when this page last looked. */
let seen = '';
const listeners = new Set<() => void>();

function inCookie(): string {
  const kept = document.cookie.split('; ').find(c => c.startsWith(`${ME_COOKIE}=`));
  try {
    return decodeURIComponent(kept?.slice(ME_COOKIE.length + 1) ?? '');
  } catch {
    return '';
  }
}

const current = (): string => (said ??= seen = inCookie());

function tellAll(): void {
  for (const listener of listeners) listener();
}

/** On coming back to this page: something else may have been said in another tab. */
function lookAgain(): void {
  const now = inCookie();
  if (now === seen) return;
  said = seen = now;
  tellAll();
}

function subscribe(listener: () => void): () => void {
  for (const back of ['focus', 'pageshow', 'visibilitychange']) window.addEventListener(back, lookAgain); // added once, however often it is asked for
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What the person looking says they study. `sent`: as the server had it when it made the page. */
export function useMe(sent = ''): Me {
  const text = useSyncExternalStore(subscribe, current, () => sent);
  return useMemo(() => readMe(text), [text]);
}

/** Remembers it for next time, on every page of the site. */
export function setMe(me: Me): void {
  said = meText(me);
  document.cookie = `${ME_COOKIE}=${encodeURIComponent(said)}; path=/; max-age=${said ? YEAR_S : 0}; samesite=lax`;
  seen = inCookie();
  tellAll();
}
