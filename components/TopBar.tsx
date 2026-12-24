'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Brand from '@/components/brand/Brand';
import { spotsHref } from '@/components/spots/href';
import TimeChip from '@/components/time/TimeChip';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
  /** Why live data is missing or out of date, shown under the controls. */
  error?: string | null;
}

export default function TopBar({ at, onAt, error }: Props) {
  const pathname = usePathname();
  return (
    <header className="topbar">
      <Brand link />
      <div className="topbar-right">
        <TimeChip at={at} onAt={onAt} />
        <Link href={spotsHref(at)} className="link" aria-current={pathname === '/spots' ? 'page' : undefined}>
          All spots
        </Link>
      </div>
      <p className="stale" role="status">
        {error}
      </p>
    </header>
  );
}

/**
 * The phone top bar: the wordmark and a time chip. The stale warning and the All spots link live in the sheet. It only shows
 * on the map page (`/`), so the wordmark is plain text: a link to the same page would drop an open place's history entry and
 * leave a Back press that does nothing.
 */
export function PhoneTopBar({ at, onAt }: Pick<Props, 'at' | 'onAt'>) {
  return (
    <header className="topbar topbar--phone">
      <Brand />
      <TimeChip at={at} onAt={onAt} />
    </header>
  );
}
