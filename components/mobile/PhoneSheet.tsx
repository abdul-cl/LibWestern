'use client';

import { type MouseEvent, type ReactNode, type Ref, useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  handleTarget,
  isResting,
  scrollToShow,
  scrollTopFor,
  settleSheet,
  SHEET_BESIDE_QUERY,
  type SheetAim,
  type SheetState,
  type SheetStops,
  sheetStateAt,
  sheetStops,
  stopToShow,
} from '@/lib/mobile/layout';
import { watchUnfolding } from '@/lib/unfold';

/** Where a reader is: the sheet's stop, and how far (px) they have scrolled what it shows. */
export interface SheetMark {
  stop: SheetState;
  top: number;
}

export interface PhoneSheetHandle {
  /** Takes the sheet to a stop: smoothly, unless `instant` or the user prefers reduced motion. */
  snapTo(state: SheetState, options?: { instant?: boolean }): void;
  state(): SheetState;
  /** How much of the map the sheet covers at each stop. Measured when asked, so it is right as soon as the sheet is there. */
  stops(): SheetStops;
  /** Shows the list under its header from the top. Beside the map the header scrolls with the list, so there is nothing to do. */
  scrollToTop(): void;
  mark(): SheetMark;
  /** Back to a mark, at once, as Back brings back a page. */
  returnTo(mark: SheetMark): void;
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
  /** From the card's edge to the end of its header. */
  header: number;
}

/** One of the sheet's own elements. Some are new with each view. */
const part = (sheet: HTMLElement, name: 'inset' | 'card' | 'page' | 'header' | 'body') => sheet.querySelector<HTMLElement>(`.psheet__${name}`)!;

function measure(sheet: HTMLElement): Size {
  return {
    height: sheet.clientHeight,
    inset: part(sheet, 'inset').getBoundingClientRect().height,
    beside: window.matchMedia(SHEET_BESIDE_QUERY).matches,
    header: Math.ceil(part(sheet, 'header').getBoundingClientRect().bottom - part(sheet, 'card').getBoundingClientRect().top),
  };
}

const sameSize = (a: Size, b: Size) => a.height === b.height && a.inset === b.inset && a.beside === b.beside && a.header === b.header;
const stopsOf = (size: Size): SheetStops => sheetStops(size.height, size.inset, size.beside, size.header);
const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The swipe-up sheet. It is a native scroll container with CSS scroll-snap stops, so momentum and accessibility come from the
 * browser and there is no drag code. The scroller itself lets touches through to the map above the card; the card takes them.
 * The card is as tall as the scroller and only its visible part (peek, half or full) shows: the spacer above it is what scrolls.
 * The handle is a button too, stepping the sheet between stops, for keyboards, switches, and wherever swiping fails.
 * On a phone turned sideways the stylesheet makes it a column beside the map, with no stops to move between.
 */
export default function PhoneSheet({ view, header, children, onStateChange, ref }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const stops = useMemo(() => (size ? stopsOf(size) : null), [size]);
  /** The size the stops are for. */
  const laid = useRef<Size | null>(null);
  // It starts at half.
  const aim = useRef<SheetAim>({ stop: 'half', gliding: false });
  // The stop it is nearest or gliding to, for the handle button's label.
  const [shown, setShown] = useState<SheetState>('half');
  /** Writes down where the sheet is (see below). */
  const publish = useRef(() => {});

  /** Reads the layout. New stops would cut a glide or a drag short, so another height of the header waits until the sheet rests. */
  const read = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const last = laid.current;
    const next = measure(el);
    if (last && (aim.current.gliding || !isResting(el.scrollTop, stopsOf(last)))) next.header = last.header;
    if (last && sameSize(last, next)) return;
    laid.current = next;
    setSize(next);
  }, []);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    read();
    // The observer runs after layout and before paint. Laying the sheet out again right there means a resize or a rotation
    // never shows it at the old size's stop.
    const observer = new ResizeObserver(() => flushSync(read));
    for (const box of [el, part(el, 'inset'), part(el, 'header')]) observer.observe(box);
    return () => observer.disconnect();
  }, [read, view]);

  // With each set of stops (the first, and a new one when a size changes) the sheet goes to the stop it belongs at,
  // and is followed from there: how much of the map it covers, on the app root, and its stop, on the scroller.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !stops) return;
    const app = el.closest<HTMLElement>('.app');
    // What was last written, so a frame that changes nothing writes nothing.
    let covered = -1;
    let nearest: SheetState | null = null;
    let state: SheetState | null = null;
    let frame = 0;

    const write = () => {
      const now = Math.round(Math.min(stops.full, Math.max(stops.peek, stops.peek + el.scrollTop)));
      if (now !== covered) {
        covered = now;
        app?.style.setProperty('--sheet-visible', `${now}px`);
      }
      const at = sheetStateAt(el.scrollTop, stops);
      if (at !== nearest) {
        nearest = at;
        onStateChange?.(at);
      }
      // A gliding sheet is already as it will be there: on its way to full, what it shows can be scrolled into place.
      const next = aim.current.gliding ? aim.current.stop : at;
      if (next !== state) {
        // Below full its page always stands at the top. Without this, it would jump back down when the sheet is raised again.
        if (state === 'full') part(el, 'body').scrollTop = 0;
        state = next;
        el.dataset.sheet = next;
        setShown(next);
      }
    };
    publish.current = write;
    const restore = () => {
      el.scrollTo({ top: scrollTopFor(aim.current.stop, stops), behavior: 'auto' });
      write();
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // A resize can scroll the sheet before its new stops come. Where that leaves it is not where it belongs.
        if (el.clientHeight !== laid.current?.height) return;
        aim.current = settleSheet(aim.current, el.scrollTop, stops);
        write();
        if (!aim.current.gliding && isResting(el.scrollTop, stops)) read();
      });
    };
    const onTakeOver = () => {
      if (!aim.current.gliding) return;
      aim.current = { ...aim.current, gliding: false };
      write();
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
  }, [stops, onStateChange, read]);

  const snapTo = useCallback(
    (stop: SheetState, options?: { instant?: boolean }) => {
      const el = scroller.current;
      const top = stops ? scrollTopFor(stop, stops) : 0;
      const smooth = !options?.instant && !lessMotion();
      aim.current = { stop, gliding: smooth && el !== null && Math.abs(el.scrollTop - top) >= 1 };
      // Before it has been laid out there is nothing to scroll: it starts at the stop it belongs at.
      if (stops) el?.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
      publish.current();
    },
    [stops],
  );

  /** Brings what is between `first` and `last` into sight: raises the sheet as far as that takes, then scrolls its page. */
  const reveal = (first: Element, last: Element, instant: boolean) => {
    const el = scroller.current;
    if (!el || !size || !stops) return;
    // Both are px down the page, so raising the sheet does not change them.
    const page = part(el, size.beside ? 'page' : 'body');
    const edge = page.getBoundingClientRect().top;
    const top = first.getBoundingClientRect().top - edge;
    const bottom = last.getBoundingClientRect().bottom - edge + size.inset;
    if (!size.beside) {
      const above = edge - part(el, 'card').getBoundingClientRect().top;
      const stop = stopToShow(above + bottom, aim.current.stop, stops);
      if (stop !== aim.current.stop) snapTo(stop, { instant });
    }
    const by = scrollToShow(top, bottom, page.clientHeight);
    // What eases open by itself needs no other motion on top.
    const smooth = !instant && last.getAnimations().length === 0 && !lessMotion();
    if (by !== 0) page.scrollBy({ top: by, behavior: smooth ? 'smooth' : 'auto' });
  };
  const follow = useEffectEvent((button: Element, content: Element) => reveal(button, content, false));
  useEffect(() => {
    if (scroller.current) return watchUnfolding(part(scroller.current, 'body'), (button, content) => follow(button, content));
  }, [view]);

  /** Lowered, all of the header is a handle, but for the controls in it and the panels they open. */
  const raiseFromPeek = (e: MouseEvent) => {
    if (shown === 'peek' && !size?.beside && !(e.target as Element).closest('a, button, input, .drop')) snapTo('half');
  };

  useImperativeHandle(
    ref,
    () => ({
      snapTo,
      state: () => (scroller.current && stops ? sheetStateAt(scroller.current.scrollTop, stops) : aim.current.stop),
      stops: () => (scroller.current ? stopsOf(measure(scroller.current)) : sheetStops(0)),
      scrollToTop() {
        if (scroller.current) part(scroller.current, 'body').scrollTop = 0;
      },
      // The body scrolls or, beside the map, the whole page. The other of the two stays at 0.
      mark() {
        const el = scroller.current;
        return { stop: aim.current.stop, top: el ? part(el, 'body').scrollTop + part(el, 'page').scrollTop : 0 };
      },
      returnTo({ stop, top }) {
        snapTo(stop, { instant: true });
        const el = scroller.current;
        if (!el) return;
        part(el, 'body').scrollTop = top;
        part(el, 'page').scrollTop = top;
      },
    }),
    [snapTo, stops],
  );

  return (
    <div className="psheet" ref={scroller} data-sheet="half">
      <div className="psheet__inset" aria-hidden="true" />
      <div className="psheet__spacer" style={{ height: stops ? stops.full - stops.peek : 0 }} aria-hidden="true" />
      {stops ? STATES.map(s => <div key={s} className="psheet__snap" style={{ top: scrollTopFor(s, stops) }} aria-hidden="true" />) : null}
      <section className="psheet__card" aria-label="Study spots" onClick={raiseFromPeek}>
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
          {/* Focus from the keyboard: at once, so it never races the browser's own scroll to it. */}
          <div className="psheet__body" onFocus={e => e.target.matches(':focus-visible') && reveal(e.target, e.target, true)}>
            <div className="psheet__content">{children}</div>
          </div>
        </div>
      </section>
    </div>
  );
}
