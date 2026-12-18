'use client';

import { type ReactNode, type Ref, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import BestTimeSection from '@/components/panel/BestTimeSection';
import FloorsSection from '@/components/panel/FloorsSection';
import RoomsSection from '@/components/panel/RoomsSection';
import SpotInfoSection from '@/components/panel/SpotInfoSection';
import TryInsteadSection from '@/components/panel/TryInsteadSection';
import WhySection from '@/components/panel/WhySection';
import { BUILDINGS } from '@/data/buildings';
import type { Anchor, AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, liveDataNote, mainSpot } from '@/lib/map/panel';
import { needsRefit, type Placement, placePopup, type PopupFit, popupMaxHeight, REFIT_MOVE_PX } from '@/lib/map/popup';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';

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

/**
 * Keeps the popup on its building: places it with placePopup whenever the building's anchor moves (the anchor store
 * fires once per frame that changed something) and whenever the popup or the layer changes size. Writes the position,
 * the side and the tail to the DOM only when they change.
 *
 * Its height is capped (popupMaxHeight, with REFIT_MOVE_PX of slack) so it fits beside its building with its tail, above
 * it when there is room: sized from where a camera glide is taking the building (`glideTo`, a fraction of the stage
 * height), else from the building's anchor once the scene has published it at the opened height (the frame after the
 * popup appears, while its entrance is still transparent); then again whenever the map area changes size, and whenever
 * the building has moved more than REFIT_MOVE_PX or the popup has changed sides (needsRefit), at most once a frame.
 */
function useAnchoredPlacement(
  layerRef: RefObject<HTMLDivElement | null>,
  popupRef: RefObject<HTMLDivElement | null>,
  anchors: AnchorStore,
  id: string,
  glideTo: number | null,
) {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const el = popupRef.current;
    const stage = layer?.offsetParent;
    if (!layer || !el || !(stage instanceof HTMLElement)) return;
    // Layer, anchors and popup positions share one frame: the map stage, which fills the layer's offset parent.
    const size = { w: 0, h: 0 };
    const view = { top: 0, right: 0, bottom: 0, left: 0 };
    const centre = { x: 0, y: 0 };
    const unknown = { x: 0, y: 0, onScreen: false };
    const mirrored = { x: 0, y: 0, onScreen: false };
    const placed: Placement = { left: 0, top: 0, side: 'above', tailX: null };
    const written = { x: NaN, y: NaN, side: '', tail: NaN, maxHeight: NaN };
    // What the height was last fitted for. Its side is that of the first placement after the fit (`sideFitted`).
    const lastFit: PopupFit = { anchorY: NaN, side: 'above' };
    let sideFitted = false;
    let refitFrame = 0;

    const measureView = () => {
      view.left = layer.offsetLeft;
      view.top = layer.offsetTop;
      view.right = view.left + layer.offsetWidth;
      view.bottom = view.top + layer.offsetHeight;
      centre.x = stage.clientWidth / 2;
      centre.y = stage.clientHeight / 2;
    };
    const measureSize = () => {
      size.w = el.offsetWidth;
      size.h = el.offsetHeight;
    };
    /**
     * Caps the popup's height for a building whose anchor is `anchorY` px down the stage, leaving REFIT_MOVE_PX of
     * slack: it keeps fitting beside the building until the building has moved far enough to fit it again.
     */
    const fit = (anchorY: number) => {
      lastFit.anchorY = anchorY;
      sideFitted = false;
      const maxHeight = Math.max(0, Math.floor(popupMaxHeight(anchorY, view, undefined, REFIT_MOVE_PX)));
      if (maxHeight === written.maxHeight) return;
      el.style.maxHeight = `${maxHeight}px`;
      written.maxHeight = maxHeight;
    };
    const anchorOf = (a: Readonly<Anchor> | undefined) => {
      if (!a) {
        unknown.x = centre.x;
        unknown.y = centre.y;
        return unknown;
      }
      if (!a.behind) return a;
      // Behind the camera the projection is mirrored through the centre: flip it, so the popup waits on the building's side.
      mirrored.x = 2 * centre.x - a.x;
      mirrored.y = 2 * centre.y - a.y;
      return mirrored;
    };
    const place = () => {
      const anchor = anchorOf(anchors.getAnchor(id));
      placePopup(anchor, size, view, undefined, placed);
      if (!sideFitted) {
        lastFit.side = placed.side;
        sideFitted = true;
      } else if (refitFrame === 0 && needsRefit(lastFit, placed, anchor.y)) {
        // A pan or zoom moved the building, or the popup changed sides: fit again in the next frame (at most once a
        // frame), from wherever the building is then.
        refitFrame = requestAnimationFrame(refit);
      }
      const x = Math.round(placed.left - view.left);
      const y = Math.round(placed.top - view.top);
      if (x !== written.x || y !== written.y) {
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        written.x = x;
        written.y = y;
      }
      if (placed.side !== written.side) {
        el.dataset.side = placed.side;
        written.side = placed.side;
      }
      const tail = placed.tailX === null ? -1 : Math.round(placed.tailX);
      if (tail !== written.tail) {
        el.dataset.tail = tail < 0 ? 'off' : 'on';
        if (tail >= 0) el.style.setProperty('--tail-x', `${tail}px`);
        written.tail = tail;
      }
    };
    const refit = () => {
      refitFrame = 0;
      fit(anchorOf(anchors.getAnchor(id)).y);
      measureSize();
      place();
    };

    measureView();
    fit(glideTo !== null ? glideTo * stage.clientHeight : anchorOf(anchors.getAnchor(id)).y);
    measureSize();
    place();
    // Unless a glide sized it, size it again from the first anchor the scene publishes now the building is open (at
    // the opened height; the popup's entrance is still transparent then).
    let refitOnOpen = glideTo === null;
    const unsubscribe = anchors.subscribe(() => {
      if (refitOnOpen) {
        refitOnOpen = false;
        fit(anchorOf(anchors.getAnchor(id)).y);
        measureSize();
      }
      place();
    });
    const resized = new ResizeObserver(() => {
      const width = view.right - view.left;
      const height = view.bottom - view.top;
      measureView();
      // The map area changed size (window, rotation, browser zoom): size again from where the building is now.
      if (view.right - view.left !== width || view.bottom - view.top !== height) fit(anchorOf(anchors.getAnchor(id)).y);
      measureSize();
      place();
    });
    resized.observe(el);
    resized.observe(layer);
    return () => {
      unsubscribe();
      resized.disconnect();
      if (refitFrame !== 0) cancelAnimationFrame(refitFrame);
    };
  }, [layerRef, popupRef, anchors, id, glideTo]);
}

/**
 * Wheel, presses and touches inside the popup stop here, so nothing reaches the map or the page; a Ctrl/⌘ + wheel or
 * trackpad pinch is also kept from zooming the page (the window-level guard never sees it). A press pins the popup.
 */
function useShield(cardRef: RefObject<HTMLDivElement | null>, onPress: () => void) {
  const press = useRef(onPress);
  useLayoutEffect(() => {
    press.current = onPress;
  });
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
      e.stopPropagation();
    };
    const down = (e: PointerEvent) => {
      e.stopPropagation();
      press.current();
    };
    const touch = (e: TouchEvent) => e.stopPropagation();
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('touchstart', touch, { passive: true });
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('touchstart', touch);
    };
  }, [cardRef]);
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
   * Where a camera glide is taking the building (a fraction of the stage height down), if one is: the popup is sized
   * for that spot and appears as the glide settles. Read when the popup appears.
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
  const [glide] = useState(glideTo);
  useAnchoredPlacement(layer, popup, anchors, buildingId, glide);
  useShield(card, onPress);

  const name = summary?.name ?? BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
  const best = summary?.best;
  const main = summary ? mainSpot(summary) : null;
  const closable = coarse || pinned;
  return (
    <PopupLayer ref={layer}>
      {/* Positioned by useAnchoredPlacement (transform, data-side, data-tail, --tail-x); React leaves those alone. */}
      <div ref={popup} className="popup">
        <div
          ref={card}
          className={glide !== null ? 'popup__inner popup__inner--after-glide' : 'popup__inner'}
          role="dialog"
          aria-label={`${name} seat chance`}
          data-testid="popup"
          onPointerEnter={e => {
            if (e.pointerType !== 'touch') onPointerEnter();
          }}
          onPointerLeave={e => {
            if (e.pointerType !== 'touch') onPointerLeave();
          }}
        >
          <div className="popup__card">
            <header className="popup__head">
              <div className="popup__titlerow">
                <h2 className="popup__title">{name}</h2>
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
            <div className="popup__body">
              {summary ? (
                <>
                  {summary.multiFloor ? <FloorsSection summary={summary} defaultOpen={!coarse} /> : null}
                  <RoomsSection summary={summary} at={at} />
                  <BestTimeSection summary={summary} at={at} />
                  <WhySection summary={summary} />
                  <TryInsteadSection summary={summary} at={at} />
                  <SpotInfoSection summary={summary} />
                </>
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
