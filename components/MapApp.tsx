'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import Legend from '@/components/Legend';
import CampusCanvas, { type CampusHandle } from '@/components/map/CampusCanvas';
import ResetViewButton from '@/components/map/ResetViewButton';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import { PlaceList, PlaceListHeader } from '@/components/mobile/PlaceList';
import BuildingPopup, { PopupFallback } from '@/components/popup/BuildingPopup';
import { usePopupState } from '@/components/popup/usePopupState';
import TopBar from '@/components/TopBar';
import { createAnchorStore } from '@/lib/map/anchors';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import { usePreventPageZoom } from '@/lib/map/usePreventPageZoom';
import { type SheetState, visibleFocusY } from '@/lib/mobile/layout';
import { usePhoneLayout } from '@/lib/mobile/usePhoneLayout';
import { isCampusData } from '@/lib/map/validate';
import { useSpots } from '@/lib/map/useSpots';
import type { CampusData } from '@/lib/map/types';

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
        send({ type: 'close' });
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
    [send, phone, choosePlace],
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
  const sceneError = useCallback(() => setSceneFailed(true), []);
  const close = useCallback(() => send({ type: 'close' }), [send]);
  const enterPopup = useCallback(() => send({ type: 'enterPopup' }), [send]);
  const leavePopup = useCallback(() => send({ type: 'leavePopup' }), [send]);
  const pressPopup = useCallback(() => {
    if (openId) send({ type: 'pin', id: openId });
  }, [send, openId]);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, close]);

  return (
    <div className={`app${phone ? ` is-phone${sheetState === 'full' ? ' sheet-full' : ''}` : ''}`}>
      <TopBar at={at} onAt={setAt} error={spots.error} />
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
          <ErrorBoundary key={openId} fallback={<PopupFallback onClose={close} />}>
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
              onClose={close}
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
              <PlaceListHeader
                at={at}
                error={spots.error}
                query={query}
                onQuery={setQuery}
                onSearchFocus={() => sheet.current?.snapTo('full')}
              />
            }
          >
            <PlaceList summaries={spots.summaries} at={at} loading={spots.loading} query={query} onPick={choosePlace} />
          </PhoneSheet>
        ) : null}
      </main>
    </div>
  );
}
