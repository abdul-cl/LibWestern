'use client';

import Link from 'next/link';
import { useState } from 'react';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
  /** True while the last refresh failed (data may be stale). */
  stale?: boolean;
}

export default function TopBar({ at, onAt, stale }: Props) {
  const [draft, setDraft] = useState(at ?? '');
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        Lib<span>Western</span>
      </Link>
      <div className="topbar-right">
        {stale && <span className="stale">Live data unavailable</span>}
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
          onChange={e => {
            setDraft(e.target.value);
            onAt(e.target.value || null);
          }}
        />
        <Link href="/check" className="link">
          Data table
        </Link>
      </div>
    </header>
  );
}
