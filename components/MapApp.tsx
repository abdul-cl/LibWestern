'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import BuildingPanel from '@/components/panel/BuildingPanel';
import Legend from '@/components/Legend';
import CampusCanvas, { type CampusHandle } from '@/components/map/CampusCanvas';
import ResetViewButton from '@/components/map/ResetViewButton';
import TopBar from '@/components/TopBar';
import { type PanelEvent, panelOpenState } from '@/lib/map/panel';
import { usePreventPageZoom } from '@/lib/map/usePreventPageZoom';
import { isCampusData } from '@/lib/map/validate';
import { useSpots } from '@/lib/map/useSpots';
import type { CampusData } from '@/lib/map/types';

export default function MapApp() {
  const [at, setAt] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [campus, setCampus] = useState<CampusData | null>(null);
  const [campusError, setCampusError] = useState<string | null>(null);
  const spots = useSpots(at);
  const map = useRef<CampusHandle>(null);
  usePreventPageZoom();

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/campus.json', { signal: ctrl.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<unknown>;
      })
      .then(body => {
        if (ctrl.signal.aborted) return;
        if (!isCampusData(body)) throw new Error('Unexpected campus data');
        setCampus(body);
      })
      .catch(e => {
        if (!ctrl.signal.aborted) setCampusError(e instanceof Error ? e.message : 'Failed to load');
      });
    return () => ctrl.abort();
  }, []);

  // Which building's panel is open (sticky: see panelOpenState). The scene reports pointer events through these.
  const dispatch = useCallback((event: PanelEvent) => setOpenId(prev => panelOpenState(prev, event)), []);
  const onHover = useCallback(
    (id: string | null) => {
      setHoveredId(id);
      dispatch({ type: 'hover', id });
    },
    [dispatch],
  );
  const onSelect = useCallback((id: string | null) => dispatch({ type: 'select', id }), [dispatch]);
  const close = useCallback(() => dispatch({ type: 'close' }), [dispatch]);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, close]);

  return (
    <div className="app">
      <TopBar at={at} onAt={setAt} error={spots.error} />
      <main className="map-wrap">
        <div
          data-testid="map-area"
          className="map-area"
          data-hovered={hoveredId ?? ''}
          data-buildings={spots.summaries.size}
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
            >
              <CampusCanvas
                ref={map}
                campus={campus}
                summaries={spots.summaries}
                hoveredId={hoveredId}
                selectedId={openId}
                onHover={onHover}
                onSelect={onSelect}
              />
            </ErrorBoundary>
          ) : (
            <p className="placeholder">{campusError ? 'Campus map unavailable' : 'Loading campus map…'}</p>
          )}
        </div>
        <div data-testid="panel-slot" className="panel-slot" data-selected={openId ?? ''}>
          {openId ? (
            <ErrorBoundary
              key={openId}
              fallback={
                <aside className="panel panel--error" role="alert">
                  <div className="panel__body">
                    <p className="pnote panel__pad pnote--error">Something went wrong showing this building.</p>
                    <button type="button" className="btn panel__fallback-close" onClick={close}>
                      Close
                    </button>
                  </div>
                </aside>
              }
            >
              <BuildingPanel
                buildingId={openId}
                summary={spots.summaries.get(openId)}
                at={at}
                loading={spots.loading}
                error={spots.error}
                onClose={close}
              />
            </ErrorBoundary>
          ) : null}
        </div>
        <Legend />
        {campus ? <ResetViewButton onClick={() => map.current?.resetView()} /> : null}
        <p className="attribution">
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </p>
      </main>
    </div>
  );
}
