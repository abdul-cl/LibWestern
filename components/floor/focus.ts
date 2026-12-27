'use client';

import { useSyncExternalStore } from 'react';

/**
 * What is pointed at and what is picked, shared by the scene and the list beside it. A store of its own, so that moving the
 * pointer leaves the rest of the page be. The page has two: one for the things on the open floor (areaKey and roomKey,
 * lib/floors/now), and one for the floors of the open building, by name.
 */
export interface FloorFocus {
  pointed(): string | null;
  picked(): string | null;
  /** What is lit up: the thing pointed at, else the picked one. */
  lit(): string | null;
  point(key: string | null): void;
  pick(key: string | null): void;
  subscribe(fn: () => void): () => void;
}

export function createFloorFocus(): FloorFocus {
  let pointed: string | null = null;
  let picked: string | null = null;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach(fn => fn());
  return {
    pointed: () => pointed,
    picked: () => picked,
    lit: () => pointed ?? picked,
    point(key) {
      if (key === pointed) return;
      pointed = key;
      tell();
    },
    pick(key) {
      if (key === picked) return;
      picked = key;
      tell();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const nothing = () => null;

export const useLit = (focus: FloorFocus): string | null => useSyncExternalStore(focus.subscribe, focus.lit, nothing);
export const usePointed = (focus: FloorFocus): string | null => useSyncExternalStore(focus.subscribe, focus.pointed, nothing);
export const usePicked = (focus: FloorFocus): string | null => useSyncExternalStore(focus.subscribe, focus.picked, nothing);
