'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import FloorBody from '@/components/floor/FloorBody';
import FloorHead from '@/components/floor/FloorHead';
import type { FloorDoors, FloorUse } from '@/components/floor/useFloor';
import Attribution from '@/components/map/Attribution';
import ResetViewButton from '@/components/map/ResetViewButton';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import PlaceDetail, { PlaceDetailHeader } from '@/components/mobile/PlaceDetail';
import PlaceBrowser, { type PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import type { UseSpots } from '@/lib/map/useSpots';
import { catchBack } from '@/lib/mobile/back';
import type { SheetState } from '@/lib/mobile/layout';
import { moveFocus } from '@/lib/moveFocus';

interface Props {
  at: string | null;
  spots: UseSpots;
  /** The chosen place, whose details the sheet shows; null: the list. */
  placeId: string | null;
  /** The open floor of that place, which the sheet shows instead, and what opens its floors. */
  floor: FloorUse;
  doors: FloorDoors | null;
  onAt(at: string): void;
  /** The list, to hand focus back to when a place closes. */
  browser: RefObject<PlaceBrowserHandle | null>;
  sheet: RefObject<PhoneSheetHandle | null>;
  onSheetState(state: SheetState): void;
  onPick(id: string): void;
  /** Back to the list. */
  onClose(): void;
  /** Null while there is no view to reset: the map is still loading, or could not start. */
  onResetView: (() => void) | null;
}

/** What the phone layout puts over the map: Reset view, the map credit, and the sheet with the list, a place's details or one of its floors. */
export default function PhoneShell({ at, spots, placeId, floor, doors, onAt, browser, sheet, onSheetState, onPick, onClose, onResetView }: Props) {
  // Search raises the sheet to full, so results stay above the keyboard: at once, not smoothly, so it never races the
  // browser's own scroll that reveals the field. (Beside the map there is nothing to raise.)
  const [raised, setRaised] = useState(false);
  const raiseForSearch = useCallback(() => {
    const handle = sheet.current;
    if (!handle) return;
    if (handle.state() !== 'full') handle.snapTo('full', { instant: true });
    setRaised(handle.state() === 'full');
  }, [sheet]);
  // The sheet may have been lowered since the field was tapped. What a search finds is a new list: it starts at its top.
  const showResults = (query: string) => {
    if (query !== '') raiseForSearch();
    sheet.current?.scrollToTop();
  };
  const followSheet = useCallback(
    (state: SheetState) => {
      onSheetState(state);
      if (state !== 'full') setRaised(false);
    },
    [onSheetState],
  );
  // Raised for a search, the sheet comes down with Back before Back would leave the site.
  const searching = raised && placeId === null;
  useEffect(() => {
    if (searching) return catchBack(() => sheet.current?.snapTo('half'));
  }, [searching, sheet]);
  const canPick = useCallback((buildingId: string) => spots.summaries.has(buildingId), [spots.summaries]);
  // Back leaves an open floor for its place. Focus goes along: to the floor's name, and back to its line in the place.
  const { view: floorView, focus, close: closeFloor } = floor;
  const floorName = floorView?.floor.floor ?? null;
  const onFloor = floorName !== null;
  useEffect(() => {
    if (onFloor) return catchBack(closeFloor);
  }, [onFloor, closeFloor]);
  const lastFloor = useRef<string | null>(null);
  useEffect(() => {
    const left = lastFloor.current;
    lastFloor.current = floorName;
    if (floorName !== null && left === null) moveFocus(document.querySelector<HTMLElement>('[data-place-title]'));
    else if (floorName === null && left !== null) moveFocus(document.querySelector<HTMLElement>(`.pdetail [data-floor='${left}']`));
  }, [floorName]);

  return (
    <>
      {onResetView ? <ResetViewButton onClick={onResetView} /> : null}
      <Attribution />
      <PlaceBrowser
        ref={browser}
        summaries={spots.summaries}
        viewsAt={spots.viewsAt}
        at={at}
        loading={spots.loading}
        error={spots.error}
        onPick={onPick}
        onSearchStart={raiseForSearch}
        onSearch={showResults}
      >
        {({ header, body }) => (
          <PhoneSheet
            ref={sheet}
            view={floorView ? `${placeId}/floor` : placeId}
            onStateChange={followSheet}
            header={
              floorView && doors ? (
                <FloorHead view={floorView} viewsAt={spots.viewsAt} onFloor={doors.open} onBack={closeFloor} />
              ) : placeId ? (
                <PlaceDetailHeader buildingId={placeId} summary={spots.summaries.get(placeId)} viewsAt={spots.viewsAt} error={spots.error} onBack={onClose} />
              ) : (
                header
              )
            }
          >
            {floorView ? (
              <div className="pdetail">
                <FloorBody key={floorName} view={floorView} focus={focus} onAt={onAt} />
              </div>
            ) : placeId ? (
              <PlaceDetail summary={spots.summaries.get(placeId)} at={at} loading={spots.loading} error={spots.error} doors={doors} onPick={onPick} canPick={canPick} />
            ) : (
              body
            )}
          </PhoneSheet>
        )}
      </PlaceBrowser>
    </>
  );
}
