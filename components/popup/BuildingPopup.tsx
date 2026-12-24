'use client';

import { type ReactNode, type Ref, useId, useRef } from 'react';
import PlaceSections from '@/components/place/PlaceSections';
import { BUILDINGS } from '@/data/buildings';
import type { AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, liveDataNote, mainSpot } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';
import { useAnchoredPlacement } from './useAnchoredPlacement';
import { useGliding } from './useGliding';
import { usePopupFocus } from './usePopupFocus';
import { useShield } from './useShield';

// The popup lives outside the map stage (a sibling of the map area), so wheel, drags and taps inside it never reach the
// map controls. It follows its building with direct style writes driven by the anchor store, never a React render.

/** The area the popup may use: the map minus the safe areas and the strip kept for the key, reset button and attribution. */
export function PopupLayer({ children, ref }: { children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="popup-layer">
      {children}
    </div>
  );
}

/** Shown in place of the popup if it fails to render. */
export function PopupFallback({ onClose }: { onClose(): void }) {
  return (
    <PopupLayer>
      <div className="popup-error" role="alert">
        <p className="pnote pnote--error">Something went wrong showing this building.</p>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </PopupLayer>
  );
}

interface Props {
  buildingId: string;
  summary: BuildingSummary | undefined;
  at: string | null;
  /** /api/spots is still answering the first time for this `at`. */
  loading: boolean;
  /** Why /api/spots has no data, if it failed. */
  error: string | null;
  /** Pinned by a click or tap, rather than a hover preview. */
  pinned: boolean;
  /** Touch screen: no section open at first, and always a close button. */
  coarse: boolean;
  /**
   * Where a camera glide is taking the building (a fraction of the stage height down), if one is. The popup hides until
   * the building is in place, then opens there.
   */
  glideTo: number | null;
  anchors: AnchorStore;
  onClose(): void;
  onPointerEnter(): void;
  onPointerLeave(): void;
  /** A press anywhere in the popup: it should stay open (a pin). */
  onPress(): void;
}

/** A card anchored above (or below) a study building: name, hours, seat chance, then the dropdown sections. */
export default function BuildingPopup({ buildingId, summary, at, loading, error, pinned, coarse, glideTo, anchors, onClose, onPointerEnter, onPointerLeave, onPress }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const gliding = useGliding(anchors, buildingId, glideTo);
  useAnchoredPlacement({ layerRef: layer, popupRef: popup, headRef: head, bodyRef: body }, anchors, buildingId, !gliding);
  useShield(card, onPress);
  usePopupFocus(popup, title, pinned, !gliding);

  const name = summary?.name ?? BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
  const best = summary?.best;
  const main = summary ? mainSpot(summary) : null;
  const closable = coarse || pinned;
  return (
    <PopupLayer ref={layer}>
      {/* Positioned by useAnchoredPlacement (transform, max-height, data-side, data-tail, data-tight and two variables). */}
      <div ref={popup} className={gliding ? 'popup is-waiting' : 'popup'}>
        <div
          ref={card}
          className="popup__inner"
          role="dialog"
          aria-labelledby={titleId}
          data-testid="popup"
          onPointerEnter={e => {
            if (e.pointerType !== 'touch') onPointerEnter();
          }}
          onPointerLeave={e => {
            if (e.pointerType !== 'touch') onPointerLeave();
          }}
        >
          <div className="popup__card">
            <header ref={head} className="popup__head">
              <div className="popup__titlerow">
                <h2 ref={title} id={titleId} className="popup__title" tabIndex={-1}>
                  {name}
                </h2>
                {/* Always laid out, so pinning a preview (which shows it) never shifts the content under the pointer. */}
                <button
                  type="button"
                  className={closable ? 'popup__close' : 'popup__close is-hidden'}
                  onClick={onClose}
                  aria-label="Close"
                  aria-hidden={closable ? undefined : true}
                  tabIndex={closable ? undefined : -1}
                >
                  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                    <path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {summary && best && main ? (
                <>
                  <p className="popup__hours">{hoursLine(main.estimate, viewedAt(at, new Date()))}</p>
                  <div className="popup__status">
                    <span className="badge" style={{ color: statusColor(best.label), borderColor: statusColor(best.label) }}>
                      <span className="badge__dot" style={{ background: statusColor(best.label) }} />
                      {best.label}
                      {best.percent !== null ? ` · ${best.percent}%` : ''}
                    </span>
                    <span className="popup__conf">Estimate · confidence {best.confidence}</span>
                  </div>
                </>
              ) : null}
            </header>
            <div ref={body} className="popup__body">
              {summary ? (
                <PlaceSections summary={summary} at={at} floorsOpen={!coarse} />
              ) : (
                <p className={`pnote popup__note${error ? ' pnote--error' : ''}`} role="status">
                  {liveDataNote(loading, error)}
                </p>
              )}
            </div>
          </div>
          <svg className="popup__tail" viewBox="0 0 18 9" width="18" height="9" aria-hidden="true">
            <path d="M0 0 9 9 18 0" />
          </svg>
        </div>
      </div>
    </PopupLayer>
  );
}
