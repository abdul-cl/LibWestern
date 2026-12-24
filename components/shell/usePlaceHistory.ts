'use client';

import { useEffect, useEffectEvent, useRef } from 'react';
import { createPlaceHistory, type PlaceHistory } from '@/lib/mobile/history';

interface Options {
  /** The phone layout is showing. */
  phone: boolean;
  /** The open place (on desktop, the one whose popup is pinned). */
  place: string | null;
  /** Back or Forward has reached a place, or left one. */
  onOpen(id: string): void;
  onClose(): void;
}

/** Keeps the browser history in step with the open place, so Back closes it on phones. The rules are in lib/mobile/history. */
export function usePlaceHistory({ phone, place, onOpen, onClose }: Options): void {
  const places = useRef<PlaceHistory | null>(null);
  const open = useEffectEvent(onOpen);
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const mine = createPlaceHistory(window.history, { open: id => open(id), close: () => close() });
    places.current = mine;
    window.addEventListener('popstate', mine.moved);
    return () => window.removeEventListener('popstate', mine.moved);
  }, []);
  useEffect(() => {
    places.current?.follow(place, phone);
  }, [place, phone]);
}
