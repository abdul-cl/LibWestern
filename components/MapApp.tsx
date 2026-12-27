'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFloor } from '@/components/floor/useFloor';
import { useFreeArea } from '@/components/floor/useFreeArea';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import { usePopupState } from '@/components/popup/usePopupState';
import DesktopShell from '@/components/shell/DesktopShell';
import MapArea from '@/components/shell/MapArea';
import PhoneShell from '@/components/shell/PhoneShell';
import { usePlaceActions } from '@/components/shell/usePlaceActions';
import TopBar, { PhoneTopBar } from '@/components/TopBar';
import { FLOOR_PLANS } from '@/data/floors';
import { createAnchorStore } from '@/lib/map/anchors';
import { ALL_CLOSED_NOTE, allClosed } from '@/lib/map/buildings';
import { lastPicked, rememberPicked } from '@/lib/map/pickedTime';
import { useCampus } from '@/lib/map/useCampus';
import { usePreventPageZoom } from '@/lib/map/usePreventPageZoom';
import { useSpots } from '@/lib/map/useSpots';
import type { SheetState } from '@/lib/mobile/layout';
import { usePhoneLayout } from '@/lib/mobile/usePhoneLayout';
import { useMe } from '@/lib/useMe';

/**
 * The map page: the state both layouts share, the top bar and the map, and over the map the desktop's or the phone's shell.
 * The map is not inside the shells: crossing the phone breakpoint swaps one for the other, and the 3D scene has to outlive
 * that (its view, its WebGL context, the place that is open).
 */
export default function MapApp() {
  const [at, setAt] = useState(lastPicked);
  useEffect(() => rememberPicked(at), [at]);
  const me = useMe();
  const spots = useSpots(at, me);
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
  const { map, mapArea, sheet, glideTo, onHover, onSelect, onGoTo, choosePlace, holdPlace, closePlace, goHome } = usePlaceActions({ phone, popup, openId, pinnedId, anchors, browser, send });
  const floorPanel = useRef<HTMLElement>(null);
  const free = useFreeArea({ mapArea, panel: floorPanel, sheet, phone });
  const floor = useFloor({ openId, pinnedId, summaries: spots.summaries, viewsAt: spots.viewsAt, at, me, free });
  const { show, close: closeFloor } = floor;
  const openFloor = useCallback(
    (id: string, name: string) => {
      holdPlace(id);
      show(id, name);
    },
    [holdPlace, show],
  );
  const home = useCallback(() => {
    closeFloor();
    goHome();
  }, [closeFloor, goHome]);
  const doors = openId !== null && FLOOR_PLANS[openId] && campus && !sceneFailed ? { focus: floor.floors, open: (name: string) => openFloor(openId, name) } : null;
  const sceneError = useCallback(() => setSceneFailed(true), []);
  const note = spots.error ?? (!spots.stale && allClosed(spots.summaries) ? ALL_CLOSED_NOTE : null);
  // Lowered or raised, the phone's sheet leaves an open floor another part of the map, and so does a note under the top bar.
  const noted = note !== null;
  useEffect(() => map.current?.refitFloor(), [map, sheetState, noted]);
  const resetView = campus && !sceneFailed ? () => map.current?.resetView() : null;

  return (
    <div className={`app${phone ? ` is-phone${sheetState === 'full' ? ' sheet-full' : ''}` : ''}`} data-stale={spots.stale || undefined}>
      {phone ? <PhoneTopBar at={at} onAt={setAt} onHome={home} /> : <TopBar at={at} onAt={setAt} note={note} onHome={home} />}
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
          floor={floor.scene}
          focus={floor.focus}
          floors={doors?.focus ?? null}
          onFloor={openFloor}
          onLeaveFloor={closeFloor}
          onSceneError={sceneError}
        />
        {phone ? (
          <PhoneShell
            at={at}
            spots={spots}
            placeId={pinnedId}
            floor={floor}
            doors={doors}
            onAt={setAt}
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
            floor={floor}
            doors={doors}
            floorPanel={floorPanel}
            onAt={setAt}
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
