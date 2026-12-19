'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import Legend from '@/components/Legend';
import CampusCanvas, { type CampusHandle } from '@/components/map/CampusCanvas';
import ResetViewButton from '@/components/map/ResetViewButton';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import PlaceDetail, { PlaceDetailHeader } from '@/components/mobile/PlaceDetail';
import { PlaceList, PlaceListHeader } from '@/components/mobile/PlaceList';
import BuildingPopup, { PopupFallback } from '@/components/popup/BuildingPopup';
import { usePopupState } from '@/components/popup/usePopupState';
import TopBar, { PhoneTopBar } from '@/components/TopBar';
import { createAnchorStore } from '@/lib/map/anchors';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import { usePreventPageZoom } from '@/lib/map/usePreventPageZoom';
import { CLOSE_WAIT_MS, closeAction, PLACE_STATE_KEY, syncHistory } from '@/lib/mobile/history';
import { type SheetState, visibleFocusY } from '@/lib/mobile/layout';
import { usePhoneLayout } from '@/lib/mobile/usePhoneLayout';
import { isCampusData } from '@/lib/map/validate';
import { useSpots } from '@/lib/map/useSpots';
import type { CampusData } from '@/lib/map/types';

/** The building id of the history entry we pushed for an open place, if the current entry is one. */
function ourEntry(): string | null {
  const state = window.history.state as Record<string, unknown> | null;
  const id = state?.[PLACE_STATE_KEY];
  return typeof id === 'string' ? id : null;
}

/** A tapped building glides to this far down the map (a fraction of its height), leaving room for the popup above it. */
const TAP_FOCUS_Y = 0.68;
/** An edge pointer clicked with a mouse glides its building to the middle of the map. */
const CLICK_FOCUS_Y = 0.5;

export default function MapApp() {
  const [at, setAt] = useState<string | null>(null);
  const [campus, setCampus] = useState<CampusData | null>(null);
  const [campusError, setCampusError] = useState<string | null>(null);
  const spots = useSpots(at);
  const map = useRef<CampusHandle>(null);
  const [anchors] = useState(createAnchorStore);
  const [popup, send] = usePopupState();
  // The building a camera glide is bringing into place, and where to: its popup is sized for that spot and appears as
  // the glide settles.
  const [glide, setGlide] = useState<{ id: string; screenY: number } | null>(null);
  // The 3D scene could not start (e.g. no WebGL): the map area shows a card instead, and there is no view to reset.
  const [sceneFailed, setSceneFailed] = useState(false);
  const coarse = useCoarsePointer();
  const phone = usePhoneLayout();
  const sheet = useRef<PhoneSheetHandle>(null);
  const mapArea = useRef<HTMLDivElement>(null);
  const [sheetState, setSheetState] = useState<SheetState>('half');
  const [query, setQuery] = useState('');
  usePreventPageZoom();
  const openId = popup.mode === 'closed' ? null : popup.id;
  const pinnedId = popup.mode === 'pinned' ? openId : null;
  const openIdRef = useRef<string | null>(null);
  const listScroll = useRef(0);
  // A close by Back waits for its popstate (see closeAction). Meanwhile a chosen place waits too, as the popstate would
  // close it, and opens once the close is done.
  const closing = useRef(false);
  const queued = useRef<string | null>(null);
  const closingTimer = useRef(0);
  useEffect(() => {
    openIdRef.current = openId;
  });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/campus.json', { signal: ctrl.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<unknown>;
      })
      .then(body => {
        if (ctrl.signal.aborted) return;
        if (!isCampusData(body)) throw new Error('Unexpected campus data');
        setCampus(body);
      })
      .catch(e => {
        if (!ctrl.signal.aborted) setCampusError(e instanceof Error ? e.message : 'Failed to load');
      });
    return () => ctrl.abort();
  }, []);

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
  const choosePlace = useCallback(
    (id: string) => {
      if (closing.current) {
        queued.current = id;
        return;
      }
      // Remember where the list was, to come back to it.
      if (openIdRef.current === null) listScroll.current = document.querySelector<HTMLElement>('.psheet__body')?.scrollTop ?? 0;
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
  // The one way a place closes (Back, an empty-map tap, Esc, the popup's close button). With our history entry on top, Back
  // does it and popstate sends the close; otherwise it closes directly.
  const closePlace = useCallback(() => {
    const action = closeAction(closing.current, openIdRef.current !== null, ourEntry() !== null);
    if (action === 'wait') {
      queued.current = null; // closing again is the latest wish: a place chosen meanwhile stays shut
      return;
    }
    if (action === 'close') {
      send({ type: 'close' });
      return;
    }
    closing.current = true;
    closingTimer.current = window.setTimeout(() => {
      closing.current = false;
      queued.current = null;
    }, CLOSE_WAIT_MS);
    window.history.back();
  }, [send]);
  const choosePlaceRef = useRef(choosePlace);
  useEffect(() => {
    choosePlaceRef.current = choosePlace;
  });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  // A stale entry from before a reload must not reopen an old place (browsers keep history.state across reloads).
  useEffect(() => {
    if (ourEntry() === null) return;
    const rest = { ...(window.history.state as Record<string, unknown>) };
    delete rest[PLACE_STATE_KEY];
    window.history.replaceState(rest, '');
  }, []);
  // Back and Forward: an entry without a place closes any open one; with one (Forward) it opens that place. A close by
  // Back is done here, so closing works again, and a place chosen while it was on its way opens now with a fresh entry.
  useEffect(() => {
    const open = (id: string) => {
      if (phoneRef.current) choosePlaceRef.current(id);
      else send({ type: 'pin', id });
    };
    const onPop = () => {
      window.clearTimeout(closingTimer.current);
      closing.current = false;
      const next = queued.current;
      queued.current = null;
      const id = ourEntry();
      if (id === null) send({ type: 'close' });
      else open(id);
      if (next !== null) open(next);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.clearTimeout(closingTimer.current);
    };
  }, [send]);
  // On phones an open place has a history entry, so Back closes it (see syncHistory).
  const prevOpen = useRef<string | null>(null);
  const lastPhone = useRef(phone);
  useEffect(() => {
    const crossed = lastPhone.current !== phone;
    lastPhone.current = phone;
    const prev = prevOpen.current;
    prevOpen.current = pinnedId;
    const action = syncHistory({ phone, crossed, prevOpen: prev, open: pinnedId, top: ourEntry() });
    if (action === 'none') return;
    if (action === 'back') {
      window.history.back();
      return;
    }
    const state = { ...(window.history.state as Record<string, unknown> | null), [PLACE_STATE_KEY]: pinnedId };
    if (action === 'push') window.history.pushState(state, '');
    else window.history.replaceState(state, '');
  }, [pinnedId, phone]);
  // Focus follows the place: its name when it opens, its row (or, if search has filtered that out, the list's title) when
  // the list comes back. Never the search field: that could open the keyboard unasked.
  const prevFocus = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevFocus.current;
    prevFocus.current = openId;
    if (!phoneRef.current || prev === openId) return;
    const body = document.querySelector<HTMLElement>('.psheet__body');
    if (openId !== null) {
      if (body) body.scrollTop = 0;
      document.querySelector<HTMLElement>('[data-place-title]')?.focus({ preventScroll: true });
      return;
    }
    if (body) body.scrollTop = listScroll.current;
    const row = prev === null ? null : document.querySelector<HTMLElement>(`.prow[data-place="${CSS.escape(prev)}"]`);
    (row ?? document.querySelector<HTMLElement>('[data-list-title]'))?.focus({ preventScroll: true });
  }, [openId]);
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
  const detailId = phone && popup.mode === 'pinned' ? openId : null;
  // Search raises the sheet to full, so results stay above the keyboard: at once, not smoothly, so it never races the
  // browser's own scroll that reveals the field.
  const raiseForSearch = useCallback(() => {
    const handle = sheet.current;
    if (handle && handle.state() !== 'full') handle.snapTo('full', { instant: true });
  }, []);
  const canPick = useCallback((buildingId: string) => spots.summaries.has(buildingId), [spots.summaries]);
  const sceneError = useCallback(() => setSceneFailed(true), []);
  const enterPopup = useCallback(() => send({ type: 'enterPopup' }), [send]);
  const leavePopup = useCallback(() => send({ type: 'leavePopup' }), [send]);
  const pressPopup = useCallback(() => {
    if (openId) send({ type: 'pin', id: openId });
  }, [send, openId]);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePlace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, closePlace]);

  return (
    <div className={`app${phone ? ` is-phone${sheetState === 'full' ? ' sheet-full' : ''}` : ''}`}>
      {phone ? <PhoneTopBar at={at} onAt={setAt} /> : <TopBar at={at} onAt={setAt} error={spots.error} />}
      <main className="map-wrap">
        <div
          ref={mapArea}
          data-testid="map-area"
          className="map-area"
          data-hovered={popup.hoverId ?? ''}
          data-popup={popup.mode}
          data-open={openId ?? ''}
          data-buildings={spots.summaries.size}
          data-campus={campus ? 'ready' : campusError ? 'error' : 'loading'}
        >
          {campus ? (
            <ErrorBoundary
              fallback={
                <div className="map-fallback" role="alert">
                  <p>The 3D map can&apos;t run on this device.</p>
                  <Link href="/check" className="map-fallback__link">
                    Open the data table
                  </Link>
                </div>
              }
              onError={sceneError}
            >
              <CampusCanvas
                ref={map}
                campus={campus}
                summaries={spots.summaries}
                anchors={anchors}
                hoveredId={phone ? null : popup.hoverId}
                selectedId={openId}
                pinned={popup.mode === 'pinned'}
                phone={phone}
                onHover={onHover}
                onSelect={onSelect}
                onGoTo={onGoTo}
              />
            </ErrorBoundary>
          ) : (
            <p className="placeholder">{campusError ? 'Campus map unavailable' : 'Loading campus map…'}</p>
          )}
        </div>
        {/* Outside the map stage, so scrolling and pressing in the popup never move the map. */}
        {openId && !phone ? (
          <ErrorBoundary key={openId} fallback={<PopupFallback onClose={closePlace} />}>
            <BuildingPopup
              buildingId={openId}
              summary={spots.summaries.get(openId)}
              at={at}
              loading={spots.loading}
              error={spots.error}
              pinned={popup.mode === 'pinned'}
              coarse={coarse}
              glideTo={popup.mode === 'pinned' && glide?.id === openId ? glide.screenY : null}
              anchors={anchors}
              onClose={closePlace}
              onPointerEnter={enterPopup}
              onPointerLeave={leavePopup}
              onPress={pressPopup}
            />
          </ErrorBoundary>
        ) : null}
        {phone ? null : <Legend />}
        {campus && !sceneFailed ? <ResetViewButton onClick={() => map.current?.resetView()} /> : null}
        <p className="attribution">
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </p>
        {phone ? (
          <PhoneSheet
            ref={sheet}
            onStateChange={setSheetState}
            header={
              detailId ? (
                <PlaceDetailHeader buildingId={detailId} summary={spots.summaries.get(detailId)} at={at} onBack={closePlace} />
              ) : (
                <PlaceListHeader
                  at={at}
                  error={spots.error}
                  query={query}
                  onQuery={setQuery}
                  onSearchStart={raiseForSearch}
                />
              )
            }
          >
            {detailId ? (
              <PlaceDetail
                key={detailId}
                buildingId={detailId}
                summary={spots.summaries.get(detailId)}
                at={at}
                loading={spots.loading}
                error={spots.error}
                onBack={closePlace}
                onPick={choosePlace}
                canPick={canPick}
              />
            ) : (
              <PlaceList summaries={spots.summaries} at={at} loading={spots.loading} query={query} onPick={choosePlace} />
            )}
          </PhoneSheet>
        ) : null}
      </main>
    </div>
  );
}
