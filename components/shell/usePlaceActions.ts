'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { CampusHandle } from '@/components/map/CampusCanvas';
import type { PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import type { PopupEvent, PopupState } from '@/lib/map/popup';
import { visibleFocusY } from '@/lib/mobile/layout';
import { usePlaceFocus } from './usePlaceFocus';
import { usePlaceHistory } from './usePlaceHistory';

/** A tapped building glides to this far down the map (a fraction of its height), leaving room for the popup above it. */
const TAP_FOCUS_Y = 0.68;
/** An edge pointer clicked with a mouse glides its building to the middle of the map. */
const CLICK_FOCUS_Y = 0.5;

interface Options {
  /** The phone layout is showing. */
  phone: boolean;
  popup: PopupState;
  /** The building whose popup or details are open, pinned or as a hover preview. */
  openId: string | null;
  /** The pinned one: on phones, the chosen place. */
  pinnedId: string | null;
  /** The phone's list, which focus returns to when a place closes. */
  browser: RefObject<PlaceBrowserHandle | null>;
  send(e: PopupEvent): void;
}

interface PlaceActions {
  /** What the actions move and measure, for the page to attach: the camera, the map area and the phone's sheet. */
  map: RefObject<CampusHandle | null>;
  mapArea: RefObject<HTMLDivElement | null>;
  sheet: RefObject<PhoneSheetHandle | null>;
  /** Where a camera glide is taking the open building (a fraction of the map's height down), if one is. */
  glideTo: number | null;
  /** The map's input (see CampusCanvas). */
  onHover(id: string | null): void;
  onSelect(id: string | null, touch: boolean): void;
  onGoTo(id: string, touch: boolean): void;
  /** Opens a place on the phone layout. */
  choosePlace(id: string): void;
  /** Closes the open place, on either layout. */
  closePlace(): void;
}

/** What hovering, choosing and closing a place do, on both layouts. */
export function usePlaceActions({ phone, popup, openId, pinnedId, browser, send }: Options): PlaceActions {
  const map = useRef<CampusHandle>(null);
  const mapArea = useRef<HTMLDivElement>(null);
  const sheet = useRef<PhoneSheetHandle>(null);
  // The building a camera glide is bringing into place, and where to: its popup is sized for that spot and appears as
  // the glide settles.
  const [glide, setGlide] = useState<{ id: string; screenY: number } | null>(null);

  // The scene reports pointer input here; the popup state machine (lib/map/popup) decides what opens, switches and closes.
  const onHover = useCallback(
    (id: string | null) => {
      if (phone) return;
      send(id === null ? { type: 'leaveBuilding' } : { type: 'enterBuilding', id });
    },
    [send, phone],
  );
  // On a phone the chosen place is the pinned one: the sheet rises to half and the building glides into the middle of
  // the map left above it.
  const showPlace = useCallback(
    (id: string) => {
      send({ type: 'pin', id });
      setGlide(null);
      const handle = sheet.current;
      const stageH = mapArea.current?.clientHeight ?? 0;
      if (!handle || stageH <= 0) return;
      const stops = handle.stops();
      handle.snapTo('half');
      map.current?.focusBuilding(id, { screenY: visibleFocusY(stageH, stageH - stops.half) });
    },
    [send],
  );
  const { choosePlace, closePlace } = usePlaceHistory({ phone, openId, pinnedId, send, showPlace });
  usePlaceFocus(openId, phone, browser);
  // Crossing into the phone layout: a hover preview closes (nothing on a phone can end it), and a pinned place stays open,
  // brought to half and framed in the visible map once the sheet has measured itself.
  const popupRef = useRef(popup);
  useEffect(() => {
    popupRef.current = popup;
  });
  useEffect(() => {
    if (!phone) return;
    const now = popupRef.current;
    if (now.mode === 'preview') {
      send({ type: 'close' });
      return;
    }
    if (now.mode !== 'pinned' || now.id === null) return;
    const id = now.id;
    let raf = 0;
    let tries = 0;
    const frame = () => {
      const handle = sheet.current;
      const stageH = mapArea.current?.clientHeight ?? 0;
      if (!handle || stageH <= 0 || handle.stops().full <= 0) {
        if (++tries < 60) raf = requestAnimationFrame(frame);
        return;
      }
      handle.snapTo('half');
      map.current?.focusBuilding(id, { screenY: visibleFocusY(stageH, stageH - handle.stops().half) });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phone, send]);
  const onSelect = useCallback(
    (id: string | null, touch: boolean) => {
      if (id === null) {
        closePlace();
        return;
      }
      if (phone) {
        choosePlace(id);
        return;
      }
      // A tap brings the building low on the screen first, so its popup has room above it.
      if (touch) map.current?.focusBuilding(id, { screenY: TAP_FOCUS_Y });
      setGlide(touch ? { id, screenY: TAP_FOCUS_Y } : null);
      send({ type: 'pin', id });
    },
    [send, phone, choosePlace, closePlace],
  );
  // A pointer at the map's edge: glide to the building, then open its popup pinned, sized for where the building lands
  // and appearing as the glide settles (with a mouse too, so it never rides in from the edge of the map).
  const onGoTo = useCallback(
    (id: string, touch: boolean) => {
      if (phone) {
        choosePlace(id);
        return;
      }
      const screenY = touch ? TAP_FOCUS_Y : CLICK_FOCUS_Y;
      map.current?.focusBuilding(id, { screenY });
      setGlide({ id, screenY });
      send({ type: 'pin', id });
    },
    [send, phone, choosePlace],
  );

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePlace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, closePlace]);

  const glideTo = pinnedId !== null && glide?.id === pinnedId ? glide.screenY : null;
  return { map, mapArea, sheet, glideTo, onHover, onSelect, onGoTo, choosePlace, closePlace };
}
