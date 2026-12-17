'use client';

import { useCallback, useEffect, useState } from 'react';
import BuildingPanel from '@/components/panel/BuildingPanel';
import Legend from '@/components/Legend';
import CampusCanvas from '@/components/map/CampusCanvas';
import TopBar from '@/components/TopBar';
import { type PanelEvent, panelOpenState } from '@/lib/map/panel';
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
      <TopBar at={at} onAt={setAt} stale={spots.error !== null} />
      <main className="map-wrap">
        <div
          data-testid="map-area"
          className="map-area"
          data-hovered={hoveredId ?? ''}
          data-buildings={spots.summaries.size}
          data-campus={campus ? 'ready' : campusError ? 'error' : 'loading'}
        >
          {campus ? (
            <CampusCanvas
              campus={campus}
              summaries={spots.summaries}
              hoveredId={hoveredId}
              selectedId={openId}
              onHover={onHover}
              onSelect={onSelect}
            />
          ) : (
            <p className="placeholder">{campusError ? 'Campus map unavailable' : 'Loading campus map…'}</p>
          )}
        </div>
        <div data-testid="panel-slot" className="panel-slot" data-selected={openId ?? ''}>
          {openId ? <BuildingPanel key={openId} buildingId={openId} summary={spots.summaries.get(openId)} at={at} onClose={close} /> : null}
        </div>
        <Legend />
        <p className="attribution">
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </p>
      </main>
    </div>
  );
}
