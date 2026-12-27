'use client';

import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';
import type { PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import type { FreeArea } from '@/lib/floors/view';

interface Options {
  mapArea: RefObject<HTMLElement | null>;
  /** The desktop layout's panel, and the phone's sheet. */
  panel: RefObject<HTMLElement | null>;
  sheet: RefObject<PhoneSheetHandle | null>;
  phone: boolean;
}

/** The top bar's note hangs this far (px) into the map. */
const NOTE = 40;
/** Room kept between a floor and what is round it (px): the edges of the map, the panel, and the credit below. */
const MARGIN = { desktop: 28, phone: 12 };
const CREDIT = { desktop: 34, phone: 40 };
const WHOLE: FreeArea = { left: 0, top: 0, right: 1, bottom: 1 };

/** A function, always the same one, that measures the part of the map an open floor can use. */
export function useFreeArea(options: Options): () => FreeArea {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  return useCallback(() => {
    const { mapArea, panel, sheet, phone } = latest.current;
    const map = mapArea.current?.getBoundingClientRect();
    if (!map?.width || !map.height) return WHOLE;
    const layout = phone ? 'phone' : 'desktop';
    const margin = MARGIN[layout];
    const note = !phone && document.querySelector('.topbar-note:not(:empty)') ? NOTE : 0;
    const beside = phone ? 0 : (panel.current?.getBoundingClientRect().right ?? map.left) - map.left;
    // The sheet may be on its way to its stop. Raised to the top there is no map left to use: it is for when it comes down.
    const stops = phone ? sheet.current?.stops() : undefined;
    const under = stops ? (sheet.current?.state() === 'peek' ? stops.peek : stops.half) : 0;
    return {
      left: (beside + margin) / map.width,
      top: Math.max(margin, note) / map.height,
      right: 1 - margin / map.width,
      bottom: 1 - (under + CREDIT[layout]) / map.height,
    };
  }, []);
}
