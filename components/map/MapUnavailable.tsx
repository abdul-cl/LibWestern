import Link from 'next/link';

/** Stands in for the 3D map when it cannot start (e.g. no WebGL). */
export default function MapUnavailable() {
  return (
    <div className="map-fallback" role="alert">
      <p>The 3D map can&apos;t start on this device. Every estimate is still listed under All spots.</p>
      <Link href="/spots" className="map-fallback__link">
        All spots
      </Link>
    </div>
  );
}
