import Link from 'next/link';

/** Stands in for the 3D map when it cannot start (e.g. no WebGL). */
export default function MapUnavailable() {
  return (
    <div className="map-fallback" role="alert">
      <p>This device couldn&apos;t start the 3D map, but every estimate is still listed.</p>
      <Link href="/spots" className="map-fallback__link">
        All spots
      </Link>
    </div>
  );
}
