'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import { usePopupState } from '@/components/popup/usePopupState';
import DesktopShell from '@/components/shell/DesktopShell';
import MapArea from '@/components/shell/MapArea';
import PhoneShell from '@/components/shell/PhoneShell';
import { usePlaceActions } from '@/components/shell/usePlaceActions';
import TopBar, { PhoneTopBar } from '@/components/TopBar';
import { createAnchorStore } from '@/lib/map/anchors';
import { ALL_CLOSED_NOTE, allClosed } from '@/lib/map/buildings';
import { lastPicked, rememberPicked } from '@/lib/map/pickedTime';
import { useCampus } from '@/lib/map/useCampus';
import { usePreventPageZoom } from '@/lib/map/usePreventPageZoom';
import { useSpots } from '@/lib/map/useSpots';
import type { SheetState } from '@/lib/mobile/layout';
import { usePhoneLayout } from '@/lib/mobile/usePhoneLayout';

/**
 * The map page: the state both layouts share, the top bar and the map, and over the map the desktop's or the phone's shell.
 * The map is not inside the shells: crossing the phone breakpoint swaps one for the other, and the 3D scene has to outlive
 * that (its view, its WebGL context, the place that is open).
 */
export default function MapApp() {
  const [at, setAt] = useState(lastPicked);
  useEffect(() => rememberPicked(at), [at]);
  const spots = useSpots(at);
  const [anchors] = useState(createAnchorStore);
  const [popup, send] = usePopupState();
  const phone = usePhoneLayout();
  // The phone's own state, kept here for the page's classes.
  const [sheetState, setSheetState] = useState<SheetState>('half');
  const browser = useRef<PlaceBrowserHandle>(null);
  usePreventPageZoom();
  const { campus, error: campusError } = useCampus();
  // The 3D scene could not start (e.g. no WebGL): the map area shows a card instead, and there is no view to reset.
  const [sceneFailed, setSceneFailed] = useState(false);
  const openId = popup.mode === 'closed' ? null : popup.id;
  const pinnedId = popup.mode === 'pinned' ? openId : null;
  const { map, mapArea, sheet, glideTo, onHover, onSelect, onGoTo, choosePlace, closePlace } = usePlaceActions({ phone, popup, openId, pinnedId, browser, send });
  const sceneError = useCallback(() => setSceneFailed(true), []);
  const note = spots.error ?? (!spots.stale && allClosed(spots.summaries) ? ALL_CLOSED_NOTE : null);
  const resetView = campus && !sceneFailed ? () => map.current?.resetView() : null;

  return (
    <div className={`app${phone ? ` is-phone${sheetState === 'full' ? ' sheet-full' : ''}` : ''}`} data-stale={spots.stale || undefined}>
      {phone ? <PhoneTopBar at={at} onAt={setAt} /> : <TopBar at={at} onAt={setAt} note={note} />}
      <main className="map-wrap">
        <h1 className="sr-only">Study seats on a map of Western</h1>
        <MapArea
          ref={mapArea}
          map={map}
          campus={campus}
          campusError={campusError}
          summaries={spots.summaries}
          anchors={anchors}
          popup={popup}
          openId={openId}
          phone={phone}
          onHover={onHover}
          onSelect={onSelect}
          onGoTo={onGoTo}
          onSceneError={sceneError}
        />
        {phone ? (
          <PhoneShell
            at={at}
            spots={spots}
            placeId={pinnedId}
            browser={browser}
            sheet={sheet}
            onSheetState={setSheetState}
            onPick={choosePlace}
            onClose={closePlace}
            onResetView={resetView}
          />
        ) : (
          <DesktopShell
            at={at}
            spots={spots}
            anchors={anchors}
            openId={openId}
            pinned={popup.mode === 'pinned'}
            glideTo={glideTo}
            onGoTo={onGoTo}
            send={send}
            onClose={closePlace}
            onResetView={resetView}
          />
        )}
      </main>
    </div>
  );
}
