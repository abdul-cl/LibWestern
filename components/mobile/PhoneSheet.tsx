'use client';

import { type ReactNode, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type SheetState, type SheetStops, handleTarget, scrollTopFor, sheetStateAt, sheetStops } from '@/lib/mobile/layout';

export interface PhoneSheetHandle {
  /** Scrolls the sheet to a stop: smoothly, unless `instant` or the user prefers reduced motion. */
  snapTo(state: SheetState, options?: { instant?: boolean }): void;
  state(): SheetState;
  stops(): SheetStops;
}

interface Props {
  header: ReactNode;
  children: ReactNode;
  onStateChange?(state: SheetState): void;
  ref?: Ref<PhoneSheetHandle>;
}

const STATES: readonly SheetState[] = ['peek', 'half', 'full'];

/**
 * The swipe-up sheet. It is a native scroll container with CSS scroll-snap stops, so momentum and accessibility come from the
 * browser and there is no drag code. The scroller itself lets touches through to the map above the card; the card takes them.
 * The card is as tall as the scroller and only its visible part (peek, half or full) shows: the spacer above it is what scrolls.
 * The handle is a button too, stepping the sheet between stops, for keyboards, switches, and wherever swiping fails.
 */
export default function PhoneSheet({ header, children, onStateChange, ref }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const insetProbe = useRef<HTMLDivElement>(null);
  // The scroller's height and the bottom safe area (the home indicator), as last measured.
  const [size, setSize] = useState({ height: 0, inset: 0 });
  const { height } = size;
  const stops = useMemo(() => sheetStops(size.height, size.inset), [size]);
  const stopsRef = useRef(stops);
  // Declared before the effects that read it, so they always see the current stops.
  useLayoutEffect(() => {
    stopsRef.current = stops;
  }, [stops]);
  // The stop the sheet belongs at: the one it last came to rest on, or the one snapTo is taking it to. A resize, or
  // coming back to the page, re-applies it.
  const stateRef = useRef<SheetState>('half');
  // The stop nearest the sheet right now, as published (data-sheet, onStateChange, the handle button's label).
  const [shown, setShown] = useState<SheetState>('half');
  const shownRef = useRef<SheetState>('half');
  const visibleRef = useRef(-1);
  const onChange = useRef(onStateChange);
  useEffect(() => {
    onChange.current = onStateChange;
  });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const next = { height: el.clientHeight, inset: insetProbe.current?.getBoundingClientRect().height ?? 0 };
    setSize(prev => (prev.height === next.height && prev.inset === next.inset ? prev : next));
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  // Publishes the visible height on the app root and the stop on the scroller, writing only on change.
  const publish = useCallback(() => {
    const el = scroller.current;
    const st = stopsRef.current;
    if (!el || st.full <= 0) return;
    const top = el.scrollTop;
    const visible = Math.round(Math.min(st.full, Math.max(st.peek, st.peek + top)));
    if (visible !== visibleRef.current) {
      visibleRef.current = visible;
      el.closest<HTMLElement>('.app')?.style.setProperty('--sheet-visible', `${visible}px`);
    }
    const next = sheetStateAt(top, st);
    // Resting on a stop: that is where the sheet belongs now. On the way (a swipe, or a snapTo glide) it keeps the last.
    if (Math.abs(top - scrollTopFor(next, st)) < 1) stateRef.current = next;
    if (next !== shownRef.current) {
      shownRef.current = next;
      setShown(next);
      onChange.current?.(next);
    }
    if (el.dataset.sheet !== next) el.dataset.sheet = next;
  }, []);

  // Puts the sheet back on the stop it belongs at, at once.
  const reapply = useCallback(() => {
    const el = scroller.current;
    if (!el || stopsRef.current.full <= 0) return;
    const wanted = stateRef.current;
    el.scrollTo({ top: scrollTopFor(wanted, stopsRef.current), behavior: 'auto' });
    publish();
    stateRef.current = wanted;
  }, [publish]);

  // Start at half and, when the stops change (a resize, a rotation), return to the stop the sheet was on.
  useLayoutEffect(() => {
    reapply();
  }, [stops, reapply]);

  // Coming back to the page (from the back-forward cache, or another tab or app): measure again and return to the stop
  // the sheet was on, in case it moved or the window changed while the page was hidden. A new size re-applies it above.
  useEffect(() => {
    const back = () => {
      const el = scroller.current;
      if (!el) return;
      const same = el.clientHeight === stopsRef.current.full;
      measure();
      if (same) reapply();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) back();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') back();
    };
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [measure, reapply]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        publish();
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    const root = el.closest<HTMLElement>('.app');
    return () => {
      el.removeEventListener('scroll', onScroll);
      // A sheet that comes back (the window crosses the breakpoint again) starts at half.
      onChange.current?.('half');
      if (raf) cancelAnimationFrame(raf);
      root?.style.removeProperty('--sheet-visible');
    };
  }, [publish]);

  const snapTo = useCallback((state: SheetState, options?: { instant?: boolean }) => {
    const el = scroller.current;
    if (!el) return;
    // Where it belongs from now on, so a resize before it arrives takes it there, not back.
    stateRef.current = state;
    const instant = options?.instant === true || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: scrollTopFor(state, stopsRef.current), behavior: instant ? 'auto' : 'smooth' });
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      snapTo,
      state: () => (scroller.current ? sheetStateAt(scroller.current.scrollTop, stopsRef.current) : stateRef.current),
      stops: () => stopsRef.current,
    }),
    [snapTo],
  );

  return (
    <div className="psheet" ref={scroller} data-sheet="half">
      <div className="psheet__inset" ref={insetProbe} aria-hidden="true" />
      <div className="psheet__spacer" style={{ height: Math.max(0, stops.full - stops.peek) }} aria-hidden="true" />
      {height > 0 &&
        STATES.map(s => <div key={s} className="psheet__snap" style={{ top: scrollTopFor(s, stops) }} aria-hidden="true" />)}
      <section className="psheet__card" style={{ height: height || undefined }} aria-label="Study spots">
        {/* The handle sits in the header, so on iOS a drag that starts on it moves the sheet too (see the iOS rules). */}
        <div className="psheet__header">
          <button
            type="button"
            className="psheet__handle"
            aria-expanded={shown === 'full'}
            aria-label={shown === 'full' ? 'Show less' : 'Show more'}
            onClick={() => snapTo(handleTarget(stateRef.current))}
          />
          {header}
        </div>
        <div className="psheet__body">
          <div className="psheet__content">{children}</div>
        </div>
      </section>
    </div>
  );
}
