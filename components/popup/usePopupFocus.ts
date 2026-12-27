'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';
import { moveFocus } from '@/lib/moveFocus';

/** What an open popup remembers, to put keyboard focus back where it came from. */
export interface FocusTrail {
  /** What had focus when the popup was pinned. */
  opener: HTMLElement | null;
  /** The building's own pill, for when the opener is gone: an edge pointer hides once its building is in view. */
  pill: HTMLElement | null;
  /** The keyboard opened it, and focus has yet to move in. */
  pending: boolean;
}

/** Nothing in particular has focus, or what had it is gone or hidden. */
const isLoose = (doc: Document): boolean => doc.activeElement === null || doc.activeElement === doc.body;

/**
 * Set while a popup that has focus inside is closing: whether the browser draws that focus. A popup opening in its place
 * in the same update (a place was picked in it) takes the focus on; there is only ever one popup.
 */
let leaving: { drawn: boolean } | null = null;

/** The popup is being pinned: notes what has focus. If the browser draws that focus, the keyboard did the pinning. */
export function notePin(trail: FocusTrail, popup: HTMLElement): void {
  const doc = popup.ownerDocument;
  const active = doc.activeElement as HTMLElement | null;
  if (popup.contains(active)) return;
  if (leaving) {
    trail.pending = leaving.drawn;
    leaving = null;
  } else if (active && !isLoose(doc)) {
    trail.opener = active;
    trail.pending = active.matches(':focus-visible');
  }
}

/** The popup is showing: focus moves to its title, once, if the keyboard opened it and the reader is still at the map. */
export function takeFocus(trail: FocusTrail, popup: HTMLElement, title: HTMLElement): void {
  if (!trail.pending) return;
  trail.pending = false;
  const doc = popup.ownerDocument;
  const active = doc.activeElement as HTMLElement | null;
  if (active && !isLoose(doc)) {
    if (!popup.closest('main')?.contains(active) || !active.matches(':focus-visible')) return;
    trail.opener = active;
  }
  title.focus({ preventScroll: true });
}

/** The popup is closing. Focus inside it goes to what opened it, or to the pill, whichever still shows. */
export function leavePopup(trail: FocusTrail, popup: HTMLElement): void {
  const doc = popup.ownerDocument;
  const active = doc.activeElement as HTMLElement | null;
  if (!active || !popup.contains(active)) return;
  const mine = { drawn: active.matches(':focus-visible') };
  leaving = mine;
  // Once React has finished this update: until then it ignores focus events, so the pill would not hear of it.
  queueMicrotask(() => {
    if (leaving !== mine) return;
    leaving = null;
    for (const el of [trail.opener, trail.pill]) {
      if (isLoose(doc)) el?.focus({ preventScroll: true });
    }
  });
}

/** While one of the building's floors is open the popup is `away`. Back from there, focus is again on what opened the floor. */
export function useFocusBack(popupRef: RefObject<HTMLElement | null>, away: boolean, shown: boolean): void {
  const left = useRef<HTMLElement | null>(null);
  // Before the floor's own panel takes the focus, which it does once it is on the page.
  useLayoutEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    if (away) left.current = popupRef.current?.contains(active) ? active : null;
  }, [popupRef, away]);
  useLayoutEffect(() => {
    if (away || !shown) return;
    if (isLoose(document)) moveFocus(left.current);
    left.current = null;
  }, [away, shown]);
}

/**
 * Keyboard focus for the popup, a dialog that is not modal. Opened from the keyboard, it takes focus to its title as
 * soon as it shows; opened with a mouse or a finger, it leaves focus alone. Focus that is inside when it closes goes
 * back to the pill or edge pointer that opened it, or on to the popup that takes its place.
 */
export function usePopupFocus(popupRef: RefObject<HTMLElement | null>, titleRef: RefObject<HTMLElement | null>, pinned: boolean, shown: boolean): void {
  const trail = useRef<FocusTrail>({ opener: null, pill: null, pending: false });

  useLayoutEffect(() => {
    const el = popupRef.current;
    const kept = trail.current;
    kept.pill = document.querySelector<HTMLElement>('.spot-pin.is-open button');
    return () => {
      if (el) leavePopup(kept, el);
    };
  }, [popupRef]);

  useLayoutEffect(() => {
    if (pinned && popupRef.current) notePin(trail.current, popupRef.current);
  }, [popupRef, pinned]);

  useLayoutEffect(() => {
    if (pinned && shown && popupRef.current && titleRef.current) takeFocus(trail.current, popupRef.current, titleRef.current);
  }, [popupRef, titleRef, pinned, shown]);
}
