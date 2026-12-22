import type { Viewport } from 'next';
import MapLoader from '@/components/MapLoader';

// No page zoom on the map: it zooms itself (pinch and Ctrl/⌘ + wheel). Keyboard browser zoom still works, and the
// layout copes with it. Only this page: the root layout's viewport, which this adds to, leaves the others zoomable.
export const viewport: Viewport = {
  maximumScale: 1,
  userScalable: false,
};

export default function Page() {
  return <MapLoader />;
}
