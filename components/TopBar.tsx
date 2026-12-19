'use client';

import Link from 'next/link';
import { useState } from 'react';
import TimeChip from '@/components/mobile/TimeChip';
import { atBounds } from '@/lib/map/time';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
  /** Why live data is missing or out of date, shown next to the controls. */
  error?: string | null;
}

export default function TopBar({ at, onAt, error }: Props) {
  const [draft, setDraft] = useState(at ?? '');
  const bounds = atBounds(new Date());
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        Lib<span>Western</span>
      </Link>
      <div className="topbar-right">
        {error ? (
          <span className="stale" role="status">
            {error}
          </span>
        ) : null}
        <button
          type="button"
          className={`btn${at === null ? ' active' : ''}`}
          onClick={() => {
            setDraft('');
            onAt(null);
          }}
        >
          Now
        </button>
        <input
          type="datetime-local"
          aria-label="Show a time (Toronto)"
          className="time-input"
          value={draft}
          min={bounds.min}
          max={bounds.max}
          onChange={e => {
            setDraft(e.target.value);
            onAt(e.target.value || null);
          }}
        />
        <Link href="/check" className="link">
          <span className="link__long">Data table</span>
          <span className="link__short" aria-hidden="true">
            Data
          </span>
        </Link>
      </div>
    </header>
  );
}

/**
 * The phone top bar: the wordmark and a time chip. The stale warning and the Data link live in the sheet. It only shows on
 * the map page (`/`), so the wordmark is plain text: a link to the same page would drop an open place's history entry and
 * leave a Back press that does nothing.
 */
export function PhoneTopBar({ at, onAt }: Pick<Props, 'at' | 'onAt'>) {
  return (
    <header className="topbar topbar--phone">
      <span className="brand">
        Lib<span>Western</span>
      </span>
      <TimeChip at={at} onAt={onAt} />
    </header>
  );
}
