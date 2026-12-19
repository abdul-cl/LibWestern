'use client';

import dynamic from 'next/dynamic';

/** The page shell (top bar and map area) while the map chunk downloads. */
function Loading() {
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">
          Lib<span>Western</span>
        </span>
      </header>
      <main className="map-wrap">
        <div className="map-area">
          <p className="placeholder">Loading campus map…</p>
        </div>
      </main>
    </div>
  );
}

const MapApp = dynamic(() => import('@/components/MapApp'), { ssr: false, loading: Loading });

/** The map app, rendered in the browser only (WebGL), with its shell showing until its code has loaded. */
export default function MapLoader() {
  return <MapApp />;
}
