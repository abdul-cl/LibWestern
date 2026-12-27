import Link from 'next/link';
import Mark from './Mark';

/** The mark and wordmark: a link home where `link` is set, plain text otherwise (on phones; see PhoneTopBar). */
export default function Brand({ link = false }: { link?: boolean }) {
  const lockup = (
    <>
      <Mark />
      <span className="brand__name">LibWestern</span>
    </>
  );
  return link ? (
    <Link href="/" className="brand">
      {lockup}
    </Link>
  ) : (
    <span className="brand">{lockup}</span>
  );
}
