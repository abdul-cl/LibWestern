'use client';

import { useEffect, useState } from 'react';
import Legend from '@/components/Legend';
import TopBar from '@/components/TopBar';
import { isCampusData } from '@/lib/map/validate';
import { useSpots } from '@/lib/map/useSpots';
import type { CampusData } from '@/lib/map/types';

export default function MapApp() {
  const [at, setAt] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  // Tasks 3 and 4 plug these in: the scene calls onHover/onSelect, the panel reads selectedId.
  const onHover = (id: string | null) => {
    setHoveredId(id);
    if (id) setSelectedId(id);
  };
  const onSelect = (id: string | null) => setSelectedId(id);
  void onHover;
  void onSelect;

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
          <p className="placeholder">{campusError ? 'Campus map unavailable' : 'Loading campus map…'}</p>
        </div>
        <div data-testid="panel-slot" className="panel-slot" data-selected={selectedId ?? ''} />
        <Legend />
        <p className="attribution">© OpenStreetMap contributors</p>
      </main>
    </div>
  );
}
