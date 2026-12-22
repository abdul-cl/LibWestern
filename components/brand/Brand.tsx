import Link from 'next/link';

/** The wordmark: a link home where `link` is set, plain text otherwise (on phones; see PhoneTopBar). */
export default function Brand({ link = false }: { link?: boolean }) {
  const word = (
    <>
      Lib<span>Western</span>
    </>
  );
  return link ? (
    <Link href="/" className="brand">
      {word}
    </Link>
  ) : (
    <span className="brand">{word}</span>
  );
}
