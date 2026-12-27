'use client';

import { type RefObject, useCallback } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import FloorPanel from '@/components/floor/FloorPanel';
import type { FloorDoors, FloorUse } from '@/components/floor/useFloor';
import Legend from '@/components/Legend';
import Attribution from '@/components/map/Attribution';
import ResetViewButton from '@/components/map/ResetViewButton';
import BuildingPopup, { PopupFallback } from '@/components/popup/BuildingPopup';
import type { AnchorStore } from '@/lib/map/anchors';
import type { PopupEvent } from '@/lib/map/popup';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import type { UseSpots } from '@/lib/map/useSpots';

interface Props {
  at: string | null;
  spots: UseSpots;
  anchors: AnchorStore;
  /** The building whose popup is open, and whether it is pinned rather than a hover preview. */
  openId: string | null;
  pinned: boolean;
  /** Where a camera glide is taking that building, if one is (see BuildingPopup). */
  glideTo: number | null;
  /** The open floor, whose panel takes the popup's place, and what opens the building's floors. */
  floor: FloorUse;
  doors: FloorDoors | null;
  floorPanel: RefObject<HTMLElement | null>;
  onAt(at: string): void;
  /** Opens another building, gliding to it first (see CampusCanvas). */
  onGoTo(id: string, touch: boolean): void;
  send(e: PopupEvent): void;
  onClose(): void;
  /** Null while there is no view to reset: the map is still loading, or could not start. */
  onResetView: (() => void) | null;
}

/** What the desktop layout puts over the map: the building popup or an open floor's panel, the key, Reset view and the map credit. */
export default function DesktopShell({ at, spots, anchors, openId, pinned, glideTo, floor, doors, floorPanel, onAt, onGoTo, send, onClose, onResetView }: Props) {
  const coarse = useCoarsePointer();
  const enterPopup = useCallback(() => send({ type: 'enterPopup' }), [send]);
  const leavePopup = useCallback(() => send({ type: 'leavePopup' }), [send]);
  const pressPopup = useCallback(() => {
    if (openId) send({ type: 'pin', id: openId });
  }, [send, openId]);
  // Try instead: a suggested place opens like an edge pointer does, gliding there first.
  const pick = useCallback((id: string) => onGoTo(id, coarse), [onGoTo, coarse]);
  const canPick = useCallback((id: string) => spots.summaries.has(id), [spots.summaries]);

  return (
    <>
      {/* Outside the map stage, so scrolling and pressing in the popup never move the map. */}
      {openId ? (
        <ErrorBoundary key={openId} fallback={<PopupFallback onClose={onClose} />}>
          <BuildingPopup
            buildingId={openId}
            summary={spots.summaries.get(openId)}
            viewsAt={spots.viewsAt}
            at={at}
            loading={spots.loading}
            error={spots.error}
            pinned={pinned}
            coarse={coarse}
            glideTo={glideTo}
            away={floor.view !== null}
            doors={doors}
            anchors={anchors}
            onClose={onClose}
            onPointerEnter={enterPopup}
            onPointerLeave={leavePopup}
            onPress={pressPopup}
            onPick={pick}
            canPick={canPick}
          />
        </ErrorBoundary>
      ) : null}
      {floor.view && doors ? (
        <ErrorBoundary fallback={<PopupFallback onClose={floor.close} />}>
          <FloorPanel ref={floorPanel} view={floor.view} focus={floor.focus} viewsAt={spots.viewsAt} onFloor={doors.open} onBack={floor.close} onAt={onAt} />
        </ErrorBoundary>
      ) : (
        <Legend />
      )}
      {onResetView ? <ResetViewButton onClick={onResetView} /> : null}
      <Attribution />
    </>
  );
}
