'use client';

import dynamic from 'next/dynamic';
import { useLayoutEffect } from 'react';
import FirstPaint from '@/components/intro/FirstPaint';
import { opening } from '@/lib/opening';

const MapApp = dynamic(() => import('@/components/MapApp'), { ssr: false, loading: FirstPaint });

/**
 * The map app, rendered in the browser only (WebGL); until its code has loaded, its first paint stands in. The wrapper stays put
 * when one replaces the other, so the wait for a slow load is timed on it (intro.css).
 */
export default function MapLoader() {
  useLayoutEffect(() => opening.begin(), []);
  return (
    <div className="map-page">
      <MapApp />
    </div>
  );
}
