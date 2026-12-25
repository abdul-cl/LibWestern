'use client';

import { type RefObject, useCallback } from 'react';
import Attribution from '@/components/map/Attribution';
import ResetViewButton from '@/components/map/ResetViewButton';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import PlaceDetail, { PlaceDetailHeader } from '@/components/mobile/PlaceDetail';
import PlaceBrowser, { type PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import type { UseSpots } from '@/lib/map/useSpots';
import type { SheetState } from '@/lib/mobile/layout';

interface Props {
  at: string | null;
  spots: UseSpots;
  /** The chosen place, whose details the sheet shows; null: the list. */
  placeId: string | null;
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

/** What the phone layout puts over the map: Reset view, the map credit, and the sheet with the list or a place's details. */
export default function PhoneShell({ at, spots, placeId, browser, sheet, onSheetState, onPick, onClose, onResetView }: Props) {
  // Search raises the sheet to full, so results stay above the keyboard: at once, not smoothly, so it never races the
  // browser's own scroll that reveals the field.
  const raiseForSearch = useCallback(() => {
    const handle = sheet.current;
    if (handle && handle.state() !== 'full') handle.snapTo('full', { instant: true });
  }, [sheet]);
  const canPick = useCallback((buildingId: string) => spots.summaries.has(buildingId), [spots.summaries]);

  return (
    <>
      {onResetView ? <ResetViewButton onClick={onResetView} /> : null}
      <Attribution />
      <PlaceBrowser
        ref={browser}
        summaries={spots.summaries}
        at={at}
        loading={spots.loading}
        error={spots.error}
        onPick={onPick}
        onSearchStart={raiseForSearch}
      >
        {({ header, body }) => (
          <PhoneSheet
            ref={sheet}
            onStateChange={onSheetState}
            header={
              placeId ? (
                <PlaceDetailHeader buildingId={placeId} summary={spots.summaries.get(placeId)} at={at} error={spots.error} onBack={onClose} />
              ) : (
                header
              )
            }
          >
            {placeId ? (
              <PlaceDetail
                key={placeId}
                buildingId={placeId}
                summary={spots.summaries.get(placeId)}
                at={at}
                loading={spots.loading}
                error={spots.error}
                onBack={onClose}
                onPick={onPick}
                canPick={canPick}
              />
            ) : (
              body
            )}
          </PhoneSheet>
        )}
      </PlaceBrowser>
    </>
  );
}
