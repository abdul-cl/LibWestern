'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { LEGEND_ORDER } from '@/components/Legend';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, mainSpot } from '@/lib/map/panel';
import { STATUS_COLORS, statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';
import { listSubtitle, matchesQuery, rankPlaces } from '@/lib/mobile/places';

interface HeaderProps {
  at: string | null;
  error: string | null;
  query: string;
  onQuery(q: string): void;
  /** Search was focused or tapped (a tap on an already focused field brings the keyboard back without a focus event). */
  onSearchStart(): void;
}

/** The sheet's header: title, when the chances are for, a warning if live data is missing, and search. */
export function PlaceListHeader({ at, error, query, onQuery, onSearchStart }: HeaderProps) {
  return (
    <div className="plist-head">
      {/* Focus lands here when a closed place's row is filtered out of the list. */}
      <h2 className="psheet__title" tabIndex={-1} data-list-title="">
        Study spots
      </h2>
      <p className="plist-head__sub">{listSubtitle(at)}</p>
      {error ? (
        <p className="psheet__warn" role="status">
          {error}
        </p>
      ) : null}
      <input
        className="plist-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Search libraries and spots"
        aria-label="Search libraries and spots"
        value={query}
        onChange={e => onQuery(e.target.value)}
        onFocus={onSearchStart}
        onClick={onSearchStart}
        onKeyDown={e => {
          // Enter shows the results (the keyboard goes away); not the Enter that confirms an IME composition.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
      />
    </div>
  );
}

interface ListProps {
  summaries: Map<string, BuildingSummary>;
  at: string | null;
  loading: boolean;
  query: string;
  onPick(id: string): void;
}

/** The ranked, filtered rows, plus the colour key and the data table link. */
export function PlaceList({ summaries, at, loading, query, onPick }: ListProps) {
  const keyId = useId();
  const [keyOpen, setKeyOpen] = useState(false);
  const ranked = useMemo(() => rankPlaces(summaries.values()), [summaries]);
  const shown = useMemo(() => ranked.filter(s => matchesQuery(s, query)), [ranked, query]);
  const when = viewedAt(at, new Date());
  const trimmed = query.trim();

  return (
    <div className="plist">
      {summaries.size === 0 ? (
        <p className="psheet__empty" role="status">
          {loading ? 'Loading seat estimates' : 'No seat estimates yet'}
        </p>
      ) : shown.length === 0 ? (
        <p className="psheet__empty" role="status">
          {`No places match "${trimmed}". Try a building name, like Weldon.`}
        </p>
      ) : (
        <ul className="plist__rows">
          {shown.map(s => {
            const label = s.best.label;
            const percent = s.best.percent === null ? null : Math.round(s.best.percent);
            const hours = hoursLine(mainSpot(s).estimate, when, ', ');
            const color = statusColor(label);
            return (
              <li key={s.buildingId}>
                <button
                  type="button"
                  className="prow"
                  data-place={s.buildingId}
                  aria-label={`${s.name}, ${label}, ${percent === null ? '' : `${percent}%, `}${hours}`}
                  onClick={() => onPick(s.buildingId)}
                >
                  <span className="dot" style={{ background: color }} aria-hidden="true" />
                  <span className="prow__text">
                    <span className="prow__name">{s.name}</span>
                    <span className="prow__hours">{hours}</span>
                  </span>
                  <span className="prow__score" style={{ color }}>
                    {percent === null ? null : <span className="prow__pct">{`${percent}%`}</span>}
                    <span className="prow__label">{label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="plist__foot">
        <button type="button" className="plist__key-btn" aria-expanded={keyOpen} aria-controls={keyId} onClick={() => setKeyOpen(o => !o)}>
          What the colours mean
        </button>
        {keyOpen ? (
          <ul id={keyId} className="plist__key">
            {LEGEND_ORDER.map(l => (
              <li key={l}>
                <span className="dot" style={{ background: STATUS_COLORS[l] }} aria-hidden="true" />
                {l}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/check" className="plist__link">
          Data table
        </Link>
      </div>
    </div>
  );
}
