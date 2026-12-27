'use client';

import { type RefObject, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { CampusHandle } from '@/components/map/CampusCanvas';
import type { PhoneSheetHandle, SheetMark } from '@/components/mobile/PhoneSheet';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import type { AnchorStore } from '@/lib/map/anchors';
import { type PopupEvent, type PopupState, WIDE_MAP } from '@/lib/map/popup';
import { visibleFocusY } from '@/lib/mobile/layout';
import { useSheetBeside } from '@/lib/mobile/usePhoneLayout';
import { createCameraRef } from './cameraRef';
import { usePlaceFocus } from './usePlaceFocus';
import { usePlaceHistory } from './usePlaceHistory';

/** On a wide map a building brought into view goes to the middle: its popup opens beside it. */
const MIDDLE_Y = 0.5;
/** On a narrow one it goes this far down the map (a fraction of its height), leaving room for the popup above it. */
const LOW_Y = 0.68;
/** There, a building clicked with a mouse stays where it is unless its popup has less room than this (px) above and below. */
const POPUP_ROOM = 340;
/** Input that can move the map (a drag, a zoom, Reset view). */
const MOVES_MAP = ['pointerdown', 'wheel', 'keydown'] as const;

interface Options {
  /** The phone layout is showing. */
  phone: boolean;
  popup: PopupState;
  /** The building whose popup or details are open, pinned or as a hover preview. */
  openId: string | null;
  /** The pinned one: on phones, the chosen place. */
  pinnedId: string | null;
  /** Where the buildings are on screen. */
  anchors: AnchorStore;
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
  /** Pins a place for one of its floors to open, with the phone's sheet at half: the plan needs the room above it. */
  holdPlace(id: string): void;
  /** Closes the open place, on either layout. */
  closePlace(): void;
  /** Back to how the page opened: no place open, the campus in the opening view, and the phone's sheet at half. */
  goHome(): void;
}

/** What hovering, choosing and closing a place do, on both layouts. */
export function usePlaceActions({ phone, popup, openId, pinnedId, anchors, browser, send }: Options): PlaceActions {
  const [map] = useState(createCameraRef);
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
  // Glides a building into the middle of the map the sheet leaves free at half. The sheet measures itself when asked, so
  // this is right at once after a rotation, too.
  const frame = useCallback(
    (id: string) =>
      map.bring(id, () => {
        const stageH = mapArea.current?.clientHeight ?? 0;
        return sheet.current && stageH > 0 ? visibleFocusY(stageH, stageH - sheet.current.stops().half) : null;
      }),
    [map],
  );
  useEffect(() => {
    for (const type of MOVES_MAP) window.addEventListener(type, map.touched, { capture: true, passive: true });
    return () => {
      for (const type of MOVES_MAP) window.removeEventListener(type, map.touched, { capture: true });
    };
  }, [map]);
  // On a phone the chosen place is the pinned one, shown in the sheet at half. When it closes, the list comes back as it was.
  const listAt = useRef<SheetMark | null>(null);
  const choosePlace = useCallback(
    (id: string) => {
      if (pinnedId === null) listAt.current ??= sheet.current?.mark() ?? null;
      send({ type: 'pin', id });
      setGlide(null);
      sheet.current?.snapTo('half');
      frame(id);
    },
    [send, frame, pinnedId],
  );
  useLayoutEffect(() => {
    if (pinnedId !== null) return;
    if (listAt.current) sheet.current?.returnTo(listAt.current);
    listAt.current = null;
  }, [pinnedId]);
  const holdPlace = useCallback(
    (id: string) => {
      send({ type: 'pin', id });
      sheet.current?.snapTo('half');
    },
    [send],
  );
  const closePlace = useCallback(() => {
    map.forget();
    setGlide(null);
    send({ type: 'close' });
  }, [send, map]);
  const goHome = useCallback(() => {
    listAt.current = null;
    closePlace();
    sheet.current?.snapTo('half');
    map.goHome();
  }, [closePlace, map]);
  usePlaceHistory({
    phone,
    place: pinnedId,
    onOpen: id => (phone ? choosePlace(id) : send({ type: 'pin', id })),
    onClose: closePlace,
  });
  usePlaceFocus(openId, phone, browser);
  // The phone layout has just come in, or its sheet has moved between under the map and beside it (a rotation). A pinned
  // place stays open, framed in the map that is free now. A hover preview, open or about to be, closes: nothing on a
  // phone could end it.
  const beside = useSheetBeside();
  const onPhoneLayout = useEffectEvent(() => {
    if (popup.mode !== 'pinned') send({ type: 'close' });
    else if (pinnedId !== null) frame(pinnedId);
  });
  useEffect(() => {
    if (phone) onPhoneLayout();
  }, [phone, beside]);
  const onSelect = useCallback(
    (id: string | null, touch: boolean) => {
      if (id === null) {
        // They are after the map, so the list comes back no higher than the place is.
        const s = sheet.current;
        if (s && listAt.current && s.stops()[listAt.current.stop] > s.stops()[s.state()]) listAt.current = null;
        closePlace();
        return;
      }
      if (phone) {
        choosePlace(id);
        return;
      }
      // The popup opens beside the building, which stays where it is. On a map too narrow for that, a tap first brings the
      // building low on the screen, so its popup has room above it. So does a click where there is little: on a short
      // window, in the middle of it.
      const { clientWidth: width = 0, clientHeight: height = 0 } = mapArea.current ?? {};
      const y = anchors.getAnchor(id)?.y ?? 0;
      const glides = width < WIDE_MAP && (touch || Math.max(y, height - y) < Math.min(POPUP_ROOM, height * LOW_Y - 1));
      if (glides) map.bring(id, () => LOW_Y);
      setGlide(glides ? { id, screenY: LOW_Y } : null);
      send({ type: 'pin', id });
    },
    [send, phone, map, anchors, choosePlace, closePlace],
  );
  // A pointer at the map's edge: glide to the building, then open its popup pinned, sized for where the building lands
  // and appearing as the glide settles (with a mouse too, so it never rides in from the edge of the map).
  const onGoTo = useCallback(
    (id: string, touch: boolean) => {
      if (phone) {
        choosePlace(id);
        return;
      }
      const { clientWidth: width = Infinity, clientHeight: height = Infinity } = mapArea.current ?? {};
      const screenY = width < WIDE_MAP && (touch || height * MIDDLE_Y < POPUP_ROOM) ? LOW_Y : MIDDLE_Y;
      map.bring(id, () => screenY);
      setGlide({ id, screenY });
      send({ type: 'pin', id });
    },
    [send, phone, map, choosePlace],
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
  return { map, mapArea, sheet, glideTo, onHover, onSelect, onGoTo, choosePlace, holdPlace, closePlace, goHome };
}
