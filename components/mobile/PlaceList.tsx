'use client';

import Link from 'next/link';
import { type CSSProperties, type Ref, useId, useRef, useState } from 'react';
import { LEGEND_ORDER } from '@/components/Legend';
import { spotsHref } from '@/components/spots/href';
import Lock from '@/components/study/Lock';
import StudyChip from '@/components/study/StudyChip';
import { GENERIC_ERROR } from '@/lib/map/spotsState';
import { STATUS_COLORS, statusColor } from '@/lib/map/theme';
import { matchesWords, type PlaceRow } from '@/lib/mobile/places';

interface HeaderProps {
  titleRef: Ref<HTMLHeadingElement>;
  subtitle: string;
  error: string | null;
  query: string;
  onQuery(q: string): void;
  /** Search was focused or tapped (a tap on an already focused field brings the keyboard back without a focus event). */
  onSearchStart(): void;
}

/** The sheet's header: title, when the chances are for, a warning if live data is missing, search, and what someone studies. */
export function PlaceListHeader({ titleRef, subtitle, error, query, onQuery, onSearchStart }: HeaderProps) {
  const field = useRef<HTMLInputElement>(null);
  return (
    <div className="plist-head">
      {/* Focus lands here when a closed place's row is filtered out of the list. */}
      <h2 ref={titleRef} className="psheet__title" tabIndex={-1} data-list-title="">
        Study spots
      </h2>
      <p className="plist-head__sub">{subtitle}</p>
      {error ? (
        <p className="psheet__warn" role="status">
          {error}
        </p>
      ) : null}
      <div className="plist-head__row">
        <div className="plist-search">
          <input
            ref={field}
            className="plist-search__field"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Search spots"
            aria-label="Search study spots"
            value={query}
            onChange={e => onQuery(e.target.value)}
            onFocus={onSearchStart}
            onClick={onSearchStart}
            onKeyDown={e => {
              // Neither key counts while it is confirming or cancelling an IME composition.
              if (e.nativeEvent.isComposing) return;
              // Enter shows the results (the keyboard goes away).
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape' && query !== '') {
                e.preventDefault();
                e.stopPropagation();
                onQuery('');
              }
            }}
          />
          {query === '' ? null : (
            <button
              type="button"
              className="plist-search__clear"
              aria-label="Clear search"
              // A tap leaves focus, and with it the phone's keyboard, as it was. Pressed from the keyboard it hands focus on, as it goes.
              onMouseDown={e => e.preventDefault()}
              onClick={e => {
                if (e.currentTarget === document.activeElement) field.current?.focus();
                onQuery('');
              }}
            >
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
        <StudyChip low />
      </div>
    </div>
  );
}

interface ListProps {
  rows: readonly PlaceRow[];
  /** The picked time, which All spots opens at too. */
  at: string | null;
  loading: boolean;
  error: string | null;
  query: string;
  onPick(id: string): void;
  ref?: Ref<HTMLDivElement>;
}

/** What stands in for the rows when there are none. For a time that has no estimates, the header says what to do. */
function emptyLine(loading: boolean, error: string | null): string {
  if (loading) return 'Loading seat estimates';
  if (error === null) return 'No seat estimates yet';
  return error === GENERIC_ERROR ? 'Trying again every minute' : '';
}

/** The ranked, filtered rows, plus the colour key and the link to every spot. */
export function PlaceList({ rows, at, loading, error, query, onPick, ref }: ListProps) {
  const keyId = useId();
  const [keyOpen, setKeyOpen] = useState(false);
  const shown = rows.filter(r => matchesWords(r.words, query));
  const found =
    query.trim() === '' || rows.length === 0
      ? ''
      : shown.length === 0
        ? 'No study spots match'
        : `${shown.length} ${shown.length === 1 ? 'study spot matches' : 'study spots match'}`;

  return (
    <div className="plist" ref={ref}>
      {/* Always here, so that each change is read out. */}
      <p className="sr-only" role="status">
        {found}
      </p>
      {rows.length === 0 ? (
        <p className={`psheet__empty${loading ? ' plist__loading' : ''}`} role="status">
          {emptyLine(loading, error)}
        </p>
      ) : shown.length === 0 ? (
        <p className="psheet__empty">
          {`No study spots match "${query.trim()}". Try a building name, like Weldon.`}
        </p>
      ) : (
        <ul className="plist__rows">
          {shown.map(r => (
            <li key={r.id}>
              <button type="button" className="prow" data-place={r.id} aria-label={r.spoken} onClick={() => onPick(r.id)}>
                <span className="dot" style={{ background: statusColor(r.label) }} aria-hidden="true" />
                <span className="prow__text">
                  <span className="prow__name">{r.name}</span>
                  <span className="prow__hours">{r.keptFor ? `Only for ${r.keptFor.who}` : r.hours}</span>
                </span>
                {/* When a place is closed, its hours say so. */}
                {r.keptFor ? (
                  <Lock />
                ) : r.label === 'Closed' ? null : r.percent === null ? (
                  <span className="prow__none">No estimate</span>
                ) : (
                  <span className="prow__score" style={{ '--status': statusColor(r.label) } as CSSProperties}>
                    <span className="prow__pct">{`${r.percent}%`}</span>
                    <span className="prow__label">{r.label}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="plist__foot">
        <button type="button" className="plist__key-btn" aria-expanded={keyOpen} aria-controls={keyId} onClick={() => setKeyOpen(o => !o)}>
          What the colours mean
        </button>
        <Link href={spotsHref(at)} className="plist__link">
          All spots
        </Link>
        <ul id={keyId} className="plist__key" hidden={!keyOpen}>
          {LEGEND_ORDER.map(l => (
            <li key={l}>
              <span className="dot" style={{ background: STATUS_COLORS[l] }} aria-hidden="true" />
              {l}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
