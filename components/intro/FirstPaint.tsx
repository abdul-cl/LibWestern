import Brand from '@/components/brand/Brand';
import MapWait from './MapWait';

const Chip = ({ children }: { children: string }) => (
  <div className="drop">
    <span className="drop__chip">
      <span className="drop__label">{children}</span>
      <svg className="drop__chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  </div>
);

/**
 * The map page before its code has loaded, which is what the server renders: the top bar and the empty map. It has the same
 * classes as what replaces it (TopBar or PhoneTopBar, their chips, MapArea), so nothing moves when that happens. The chips and
 * the link only keep their places.
 */
export default function FirstPaint() {
  return (
    <div className="app">
      <header className="topbar">
        <Brand />
        <div className="topbar-right" inert>
          <div className="topbar-study">
            <Chip>Your program</Chip>
          </div>
          <Chip>Now</Chip>
          <span className="link">All spots</span>
        </div>
      </header>
      <main className="map-wrap">
        <h1 className="sr-only">Study seats on a map of Western</h1>
        <div className="map-area">
          <MapWait />
        </div>
      </main>
    </div>
  );
}
