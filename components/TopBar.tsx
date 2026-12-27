'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Brand from '@/components/brand/Brand';
import { spotsHref } from '@/components/spots/href';
import StudyChip from '@/components/study/StudyChip';
import TimeChip from '@/components/time/TimeChip';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
  /** A line under the controls: why live data is missing or out of date, or that everything is closed. */
  note?: string | null;
  /** What the person looking studies, as far as the server knew when it made the page (see useMe). */
  studies?: string;
}

export default function TopBar({ at, onAt, note, studies }: Props) {
  const pathname = usePathname();
  return (
    <header className="topbar">
      <Brand link />
      <div className="topbar-right">
        <div className="topbar-study">
          <StudyChip sent={studies} />
        </div>
        <TimeChip at={at} onAt={onAt} />
        <Link href={spotsHref(at)} className="link" aria-current={pathname === '/spots' ? 'page' : undefined}>
          All spots
        </Link>
      </div>
      <p className="topbar-note" role="status">
        {note}
      </p>
    </header>
  );
}

/**
 * The phone top bar: the wordmark and a time chip. The note, the All spots link and the study chip live in the sheet. It only shows
 * on the map page (`/`), so the wordmark is plain text: a link to the same page would drop an open place's history entry and
 * leave a Back press that does nothing.
 */
export function PhoneTopBar({ at, onAt }: Pick<Props, 'at' | 'onAt'>) {
  return (
    <header className="topbar">
      <Brand />
      <TimeChip at={at} onAt={onAt} />
    </header>
  );
}
