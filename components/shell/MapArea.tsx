'use client';

import Link from 'next/link';
import type { Ref } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import CampusCanvas, { type CampusHandle } from '@/components/map/CampusCanvas';
import type { AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { PopupState } from '@/lib/map/popup';
import type { CampusData } from '@/lib/map/types';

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
  /** The scene could not start (e.g. no WebGL) and a card has taken its place. */
  onSceneError(): void;
  /** Filled with the camera handle once the scene is up. */
  map: Ref<CampusHandle>;
  /** The area itself, to measure. */
  ref?: Ref<HTMLDivElement>;
}

/** The part of the page the map fills: the 3D scene, a line of text until it can start, or a card if it cannot. */
export default function MapArea({ campus, campusError, summaries, anchors, popup, openId, phone, onHover, onSelect, onGoTo, onSceneError, map, ref }: Props) {
  return (
    <div
      ref={ref}
      data-testid="map-area"
      className="map-area"
      data-hovered={popup.hoverId ?? ''}
      data-popup={popup.mode}
      data-open={openId ?? ''}
      data-buildings={summaries.size}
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
          onError={onSceneError}
        >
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
          />
        </ErrorBoundary>
      ) : (
        <p className="placeholder">{campusError ? 'Campus map unavailable' : 'Loading campus map…'}</p>
      )}
    </div>
  );
}
