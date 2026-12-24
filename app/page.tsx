import type { Viewport } from 'next';
import { preload } from 'react-dom';
import MapLoader from '@/components/MapLoader';
import { CAMPUS_URL } from '@/lib/map/loadCampus';

// No page zoom on the map: it zooms itself (pinch and Ctrl/⌘ + wheel). Keyboard browser zoom still works, and the
// layout copes with it. Only this page: the root layout's viewport, which this adds to, leaves the others zoomable.
export const viewport: Viewport = {
  maximumScale: 1,
  userScalable: false,
};

export default function Page() {
  // Otherwise the campus data is only asked for once the app's code has arrived and run. Low priority, so the code goes first.
  preload(CAMPUS_URL, { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' });
  return <MapLoader />;
}
