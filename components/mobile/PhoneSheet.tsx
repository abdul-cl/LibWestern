'use client';

import { type ReactNode, type Ref, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { handleTarget, scrollTopFor, settleSheet, SHEET_BESIDE_QUERY, type SheetAim, type SheetState, type SheetStops, sheetStateAt, sheetStops } from '@/lib/mobile/layout';

export interface PhoneSheetHandle {
  /** Takes the sheet to a stop: smoothly, unless `instant` or the user prefers reduced motion. */
  snapTo(state: SheetState, options?: { instant?: boolean }): void;
  state(): SheetState;
  /** How much of the map the sheet covers at each stop. Measured when asked, so it is right as soon as the sheet is there. */
  stops(): SheetStops;
}

interface Props {
  /** Which place the sheet shows (null: the list). Another one starts from its top. */
  view: string | null;
  header: ReactNode;
  children: ReactNode;
  onStateChange?(state: SheetState): void;
  ref?: Ref<PhoneSheetHandle>;
}

const STATES: readonly SheetState[] = ['peek', 'half', 'full'];
/** Input that can move the sheet by hand. */
const TAKES_OVER = ['pointerdown', 'wheel', 'keydown'] as const;

interface Size {
  height: number;
  /** The bottom safe area (the home indicator). */
  inset: number;
  /** The stylesheet has put the sheet beside the map. */
  beside: boolean;
}

function measure(scroller: HTMLElement, inset: HTMLElement): Size {
  return { height: scroller.clientHeight, inset: inset.getBoundingClientRect().height, beside: window.matchMedia(SHEET_BESIDE_QUERY).matches };
}

const stopsOf = (size: Size): SheetStops => sheetStops(size.height, size.inset, size.beside);

/**
 * The swipe-up sheet. It is a native scroll container with CSS scroll-snap stops, so momentum and accessibility come from the
 * browser and there is no drag code. The scroller itself lets touches through to the map above the card; the card takes them.
 * The card is as tall as the scroller and only its visible part (peek, half or full) shows: the spacer above it is what scrolls.
 * The handle is a button too, stepping the sheet between stops, for keyboards, switches, and wherever swiping fails.
 * On a phone turned sideways the stylesheet makes it a column beside the map, with no stops to move between.
 */
export default function PhoneSheet({ view, header, children, onStateChange, ref }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const insetProbe = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const stops = useMemo(() => (size ? stopsOf(size) : null), [size]);
  // It starts at half.
  const aim = useRef<SheetAim>({ stop: 'half', gliding: false });
  // The stop nearest the sheet right now, for the handle button's label.
  const [shown, setShown] = useState<SheetState>('half');

  useLayoutEffect(() => {
    const el = scroller.current;
    const inset = insetProbe.current;
    if (!el || !inset) return;
    const read = () => {
      const next = measure(el, inset);
      setSize(last => (last && last.height === next.height && last.inset === next.inset && last.beside === next.beside ? last : next));
    };
    read();
    // The observer runs after layout and before paint. Laying the sheet out again right there means a resize or a rotation
    // never shows it at the old size's stop.
    const observer = new ResizeObserver(() => flushSync(read));
    observer.observe(el);
    observer.observe(inset);
    return () => observer.disconnect();
  }, []);

  // With each set of stops (the first, and a new one after a resize or a rotation) the sheet goes to the stop it belongs at,
  // and is followed from there: how much of the map it covers, on the app root, and the stop it is nearest, on the scroller.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !stops) return;
    const app = el.closest<HTMLElement>('.app');
    // What was last written, so a frame that changes nothing writes nothing.
    let covered = -1;
    let state: SheetState | null = null;
    let frame = 0;

    const publish = () => {
      const now = Math.round(Math.min(stops.full, Math.max(stops.peek, stops.peek + el.scrollTop)));
      if (now !== covered) {
        covered = now;
        app?.style.setProperty('--sheet-visible', `${now}px`);
      }
      const next = sheetStateAt(el.scrollTop, stops);
      if (next !== state) {
        state = next;
        el.dataset.sheet = next;
        setShown(next);
        onStateChange?.(next);
      }
    };
    const restore = () => {
      el.scrollTo({ top: scrollTopFor(aim.current.stop, stops), behavior: 'auto' });
      publish();
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        aim.current = settleSheet(aim.current, el.scrollTop, stops);
        publish();
      });
    };
    const onTakeOver = () => {
      if (aim.current.gliding) aim.current = { ...aim.current, gliding: false };
    };
    // Back from another tab or app, or from the back-forward cache: a glide may have been cut off on the way.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') restore();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) restore();
    };

    restore();
    el.addEventListener('scroll', onScroll, { passive: true });
    for (const type of TAKES_OVER) el.addEventListener(type, onTakeOver, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', onScroll);
      for (const type of TAKES_OVER) el.removeEventListener(type, onTakeOver);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      app?.style.removeProperty('--sheet-visible');
    };
  }, [stops, onStateChange]);

  const snapTo = useCallback(
    (stop: SheetState, options?: { instant?: boolean }) => {
      const el = scroller.current;
      const top = stops ? scrollTopFor(stop, stops) : 0;
      const smooth = !options?.instant && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      aim.current = { stop, gliding: smooth && el !== null && Math.abs(el.scrollTop - top) >= 1 };
      // Before it has been laid out there is nothing to scroll: it starts at the stop it belongs at.
      if (stops) el?.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    },
    [stops],
  );

  useImperativeHandle(
    ref,
    () => ({
      snapTo,
      state: () => (scroller.current && stops ? sheetStateAt(scroller.current.scrollTop, stops) : aim.current.stop),
      stops: () => (scroller.current && insetProbe.current ? stopsOf(measure(scroller.current, insetProbe.current)) : sheetStops(0)),
    }),
    [snapTo, stops],
  );

  return (
    <div className="psheet" ref={scroller} data-sheet="half">
      <div className="psheet__inset" ref={insetProbe} aria-hidden="true" />
      <div className="psheet__spacer" style={{ height: stops ? stops.full - stops.peek : 0 }} aria-hidden="true" />
      {stops ? STATES.map(s => <div key={s} className="psheet__snap" style={{ top: scrollTopFor(s, stops) }} aria-hidden="true" />) : null}
      <section className="psheet__card" aria-label="Study spots">
        {/* A new page for each view, as an element keeps its scroll position, even through a time when it cannot scroll. */}
        <div className="psheet__page" key={view ?? ''}>
          {/* The handle sits in the header, so on iOS a drag that starts on it moves the sheet too (see the iOS rules). */}
          <div className="psheet__header">
            <button
              type="button"
              className="psheet__handle"
              aria-expanded={shown === 'full'}
              aria-label={shown === 'full' ? 'Show less' : 'Show more'}
              onClick={() => snapTo(handleTarget(aim.current.stop))}
            />
            {header}
          </div>
          <div className="psheet__body">
            <div className="psheet__content">{children}</div>
          </div>
        </div>
      </section>
    </div>
  );
}
