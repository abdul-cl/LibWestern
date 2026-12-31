'use client';

import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import type { AnchorStore } from '@/lib/map/anchors';

/** How long (ms) the pointer may be off the popup and its building before the popup starts to go, and how long it then fades (popup.css). */
export const LEAVE_MS = { wait: 300, fade: 140 } as const;
/** Slack round both (px), which also takes the pointer across the gap between them. */
const SLACK = 12;
/** Above the building there is more: its label stood there, and may have been what was clicked. */
const LABEL_SLACK = 48;

interface Parts {
  layerRef: RefObject<HTMLElement | null>;
  popupRef: RefObject<HTMLElement | null>;
}

interface State {
  shown: boolean;
  /** The pointer was on the building, or on its label, when the popup opened. */
  pointed: boolean;
}

/**
 * Closes the popup, while it is `shown`, once the pointer has left it and its building. Only a pointer that has been on
 * one of them can leave: a popup opened from the edge of the map, or with a glide, waits for it to come. And it has to be the pointer that
 * goes, not they: when a section closes, or the map moves, under a pointer that stays where it is, the popup stays too.
 * Fingers never hover, and a reader at the keyboard, with focus in the popup, may have the mouse lying anywhere.
 */
export function useLeaveToClose({ layerRef, popupRef }: Parts, anchors: AnchorStore, id: string, { shown, pointed }: State, onClose: () => void): void {
  const close = useEffectEvent(onClose);
  const startsOn = useRef(pointed);
  useEffect(() => {
    const el = popupRef.current;
    const stage = layerRef.current?.offsetParent;
    // The building glides into place, or the map comes back from a floor: the pointer may be anywhere by then.
    if (!shown) startsOn.current = false;
    if (!shown || !el || !stage) return;
    let here = startsOn.current;
    /** Where the pointer was before; null until it moves. */
    let last: { x: number; y: number } | null = null;
    // Its label, hidden now, can be wider than the building, and may be what was clicked.
    const label = (stage.querySelector<HTMLElement>(`[data-building="${CSS.escape(id)}"] .spot-marker__plate`)?.offsetWidth ?? 0) / 2;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const isOn = (x: number, y: number) => {
      const card = el.getBoundingClientRect();
      if (x >= card.left - SLACK && x <= card.right + SLACK && y >= card.top - SLACK && y <= card.bottom + SLACK) return true;
      const building = anchors.frameOf(id);
      if (!building) return true; // so close in that part of it is behind the camera: it is all round the pointer
      const { left, top } = stage.getBoundingClientRect();
      const [sx, sy] = [x - left, y - top];
      const middle = anchors.getAnchor(id)?.x ?? (building.left + building.right) / 2;
      const [from, to] = [Math.min(building.left, middle - label), Math.max(building.right, middle + label)];
      return sx >= from - SLACK && sx <= to + SLACK && sy >= building.top - LABEL_SLACK && sy <= building.bottom + SLACK;
    };
    const stay = () => {
      clearTimeout(timer);
      delete el.dataset.leaving;
    };
    const go = () => {
      const active = document.activeElement;
      if (el.contains(active) && active?.matches(':focus-visible')) return;
      el.dataset.leaving = 'on';
      timer = setTimeout(() => close(), LEAVE_MS.fade);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const { clientX: x, clientY: y } = e;
      // Not in the middle of a drag, which is about the map.
      if (e.buttons === 0) {
        if (isOn(x, y)) {
          here = true;
          stay();
        } else if (here) {
          here = false;
          if (!last || isOn(last.x, last.y)) timer = setTimeout(go, LEAVE_MS.wait);
        }
      }
      last = { x, y };
    };
    // Back from another window (Book opens one), the pointer may be anywhere.
    const blur = () => {
      here = false;
      stay();
    };
    window.addEventListener('pointermove', move, { capture: true, passive: true });
    window.addEventListener('blur', blur);
    return () => {
      stay();
      window.removeEventListener('pointermove', move, { capture: true });
      window.removeEventListener('blur', blur);
    };
  }, [layerRef, popupRef, anchors, id, shown]);
}
