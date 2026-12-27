'use client';

import { type CSSProperties, type ReactNode, type Ref, useId, useRef } from 'react';
import type { FloorDoors } from '@/components/floor/useFloor';
import { useMinute } from '@/components/panel/useMinute';
import PlaceSections from '@/components/place/PlaceSections';
import OnlyFor from '@/components/study/OnlyFor';
import { BUILDINGS } from '@/data/buildings';
import { confidenceText } from '@/lib/confidence';
import type { AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, liveDataNote } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';
import { useUnfolding } from '@/lib/useUnfolding';
import { useAnchoredPlacement } from './useAnchoredPlacement';
import { useGliding } from './useGliding';
import { useFocusBack, usePopupFocus } from './usePopupFocus';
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
        <p className="pnote pnote--error">This building&apos;s details couldn&apos;t be shown. Close this and open it again.</p>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </PopupLayer>
  );
}

/** The header's facts: the hours, the seat chance, and how sure it is. */
function Facts({ summary: { best, hours: open, keptFor }, at }: { summary: BuildingSummary; at: string | null }) {
  const hours = hoursLine(open, viewedAt(at, new Date(useMinute())));
  const closed = best.status === 'closed';
  return (
    <>
      <p className={closed ? 'popup__hours popup__hours--closed' : 'popup__hours'}>{hours}</p>
      {/* The hours already say when it is closed, and there is no chance to give. */}
      {keptFor ? (
        <OnlyFor keptFor={keptFor} />
      ) : closed ? null : best.percent === null ? (
        <p className="popup__none">No seat estimate</p>
      ) : (
        <p className="popup__chance" style={{ '--status': statusColor(best.label) } as CSSProperties}>
          <span className="popup__figure">{best.percent}%</span>
          <span className="sr-only"> seat chance, </span>
          <span className="popup__word">{best.label}</span>
          <span className="popup__sure">{confidenceText(best.confidence)}</span>
        </p>
      )}
    </>
  );
}

interface Props {
  buildingId: string;
  summary: BuildingSummary | undefined;
  /** The time the summary is for; it lags behind `at` while a newly picked time loads. */
  viewsAt: string | null;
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
  /** One of the building's floors is open: the popup is out of the way until the camera is back from there. */
  away: boolean;
  /** Opens the building's floors. */
  doors: FloorDoors | null;
  anchors: AnchorStore;
  onClose(): void;
  onPointerEnter(): void;
  onPointerLeave(): void;
  /** A press anywhere in the popup: it should stay open (a pin). */
  onPress(): void;
  /** Makes Try instead rows open that building, whose popup then takes this one's place. */
  onPick?: (buildingId: string) => void;
  /** Which buildings Try instead may open (the ones on the map). */
  canPick?: (buildingId: string) => boolean;
}

/** A card next to a study building: its name, hours and seat chance, then the dropdown sections. */
export default function BuildingPopup({ buildingId, summary, viewsAt, at, loading, error, pinned, coarse, glideTo, away, doors, anchors, onClose, onPointerEnter, onPointerLeave, onPress, onPick, canPick }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const gliding = useGliding(anchors, buildingId, glideTo, away);
  useAnchoredPlacement({ layerRef: layer, popupRef: popup, headRef: head, bodyRef: body }, anchors, buildingId, !gliding);
  useShield(card, onPress);
  useUnfolding(scroller);
  usePopupFocus(popup, title, pinned, !gliding);
  useFocusBack(popup, away, !gliding);

  const name = summary?.name ?? BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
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
          <div ref={scroller} className="popup__card">
            <div className="popup__contents">
              <header ref={head} className="popup__head">
                <div className="popup__titlerow">
                  <h2 ref={title} id={titleId} className="popup__title" tabIndex={-1}>
                    {name}
                  </h2>
                  {/* Always laid out, so pinning a preview (which shows it) never shifts the content under the pointer. */}
                  <button type="button" className={coarse || pinned ? 'popup__close' : 'popup__close is-hidden'} onClick={onClose} aria-label="Close">
                    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                      <path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
                {summary ? <Facts summary={summary} at={viewsAt} /> : null}
              </header>
              <div ref={body} className="popup__body">
                {summary ? (
                  <PlaceSections summary={summary} at={at} floorsOpen={!coarse} doors={doors} onPick={onPick} canPick={canPick} />
                ) : (
                  <p className={`pnote popup__note${error ? ' pnote--error' : ''}`} role="status">
                    {liveDataNote(loading, error)}
                  </p>
                )}
              </div>
            </div>
          </div>
          <svg className="popup__tail" viewBox="0 0 18 9" width="18" height="9" aria-hidden="true">
            <path d="M0 0 7.4 7.4Q9 9 10.6 7.4L18 0" />
          </svg>
        </div>
      </div>
    </PopupLayer>
  );
}
