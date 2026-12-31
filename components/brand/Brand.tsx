import Link from 'next/link';
import Mark from './Mark';

interface Props {
  /** On the map page: takes the map back to how it opened. */
  onHome?: () => void;
  /** On the other pages: a link to the map. */
  link?: boolean;
}

/** The mark and wordmark, which lead home. Plain text while the page is still loading. */
export default function Brand({ onHome, link = false }: Props) {
  const lockup = (
    <>
      <Mark />
      <span className="brand__name">LibWestern</span>
    </>
  );
  if (onHome)
    return (
      <button type="button" className="brand" aria-label="LibWestern, back to the whole campus" onClick={onHome}>
        {lockup}
      </button>
    );
  return link ? (
    <Link href="/" className="brand">
      {lockup}
    </Link>
  ) : (
    <span className="brand">{lockup}</span>
  );
}
