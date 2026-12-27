'use client';

import { type Ref, useCallback, useEffect } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import MapWait from '@/components/intro/MapWait';
import type { FloorFocus } from '@/components/floor/focus';
import CampusCanvas, { type CampusHandle } from '@/components/map/CampusCanvas';
import type { FloorScene } from '@/components/map/floor/scene';
import MapUnavailable from '@/components/map/MapUnavailable';
import type { AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { PopupState } from '@/lib/map/popup';
import type { CampusData } from '@/lib/map/types';
import { opening } from '@/lib/opening';

interface Props {
  campus: CampusData | null;
  /** Why there is no campus map, if it failed to load. */
  campusError: string | null;
  summaries: Map<string, BuildingSummary>;
  anchors: AnchorStore;
  popup: PopupState;
  /** The building whose popup or details are open, pinned or as a hover preview. */
  openId: string | null;
  phone: boolean;
  onHover(id: string | null): void;
  onSelect(id: string | null, touch: boolean): void;
  onGoTo(id: string, touch: boolean): void;
  /** The open floor and its building's floors (see CampusCanvas). */
  floor: FloorScene | null;
  focus: FloorFocus;
  floors: FloorFocus | null;
  onFloor(id: string, floor: string): void;
  onLeaveFloor(): void;
  /** The scene could not start (e.g. no WebGL) and a card has taken its place. */
  onSceneError(): void;
  /** Filled with the camera handle once the scene is up. */
  map: Ref<CampusHandle>;
  /** The area itself, to measure. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * The part of the page the map fills: the 3D scene, or a card if it cannot start. Under the scene is a line for a slow load, which
 * goes when the scene has drawn (intro.css).
 */
export default function MapArea(props: Props) {
  const { campus, campusError, summaries, anchors, popup, openId, phone, onHover, onSelect, onGoTo, floor, focus, floors, onFloor, onLeaveFloor, onSceneError, map, ref } = props;
  // With no map on its way, nothing else on the page should keep waiting for it.
  useEffect(() => {
    if (campusError) opening.skip();
  }, [campusError]);
  const sceneError = useCallback(() => {
    opening.skip();
    onSceneError();
  }, [onSceneError]);
  return (
    <div
      ref={ref}
      data-testid="map-area"
      className="map-area"
      data-hovered={popup.hoverId ?? ''}
      data-popup={popup.mode}
      data-open={openId ?? ''}
      data-floor={floor?.now.plan.floor}
      data-buildings={summaries.size}
      data-campus={campus ? 'ready' : campusError ? 'error' : 'loading'}
    >
      {campusError ? (
        <p className="map-note" role="alert">
          Couldn&apos;t load the campus map. Reload to try again.
        </p>
      ) : (
        <MapWait />
      )}
      {campus ? (
        <ErrorBoundary fallback={<MapUnavailable />} onError={sceneError}>
          <CampusCanvas
            ref={map}
            campus={campus}
            summaries={summaries}
            anchors={anchors}
            hoveredId={phone ? null : popup.hoverId}
            selectedId={openId}
            pinned={popup.mode === 'pinned'}
            phone={phone}
            onHover={onHover}
            onSelect={onSelect}
            onGoTo={onGoTo}
            floor={floor}
            focus={focus}
            floors={floors}
            onFloor={onFloor}
            onLeaveFloor={onLeaveFloor}
          />
        </ErrorBoundary>
      ) : null}
    </div>
  );
}
