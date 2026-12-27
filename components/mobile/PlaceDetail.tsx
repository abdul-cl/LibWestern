'use client';

import { type CSSProperties, useMemo } from 'react';
import type { FloorDoors } from '@/components/floor/useFloor';
import { BUILDINGS } from '@/data/buildings';
import { useMinute } from '@/components/panel/useMinute';
import PlaceSections from '@/components/place/PlaceSections';
import OnlyFor from '@/components/study/OnlyFor';
import type { BuildingSummary } from '@/lib/map/buildings';
import { confidenceText } from '@/lib/confidence';
import { liveDataNote } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { placeFacts } from '@/lib/mobile/places';

interface HeaderProps {
  buildingId: string;
  summary: BuildingSummary | undefined;
  /** The time the summary is for; it lags behind the picked one while that one's estimates load. */
  viewsAt: string | null;
  /** Why /api/spots has no data, if it failed. */
  error: string | null;
  onBack(): void;
}

interface Props extends Pick<HeaderProps, 'summary' | 'error'> {
  at: string | null;
  /** /api/spots is still answering the first time for this `at`. */
  loading: boolean;
  /** Opens the place's floors. */
  doors: FloorDoors | null;
  onPick(buildingId: string): void;
  /** Which buildings Try instead may open (the ones on the map). */
  canPick?: (buildingId: string) => boolean;
}

/**
 * The sheet's header for an open place: back to the list, the full name (focused on opening), the hours, the chance, and
 * a warning when that chance is from data a failed refresh left behind (with no data at all, the body says why instead).
 */
export function PlaceDetailHeader({ buildingId, summary, viewsAt, error, onBack }: HeaderProps) {
  const name = summary?.name ?? BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
  const minute = useMinute();
  const facts = useMemo(() => (summary ? placeFacts(summary, viewsAt, new Date(minute)) : null), [summary, viewsAt, minute]);
  return (
    <div className="pdetail-head">
      <button type="button" className="pdetail-head__back" aria-label="Back to study spots" onClick={onBack}>
        <svg viewBox="0 0 12 12" width="16" height="16" aria-hidden="true">
          <path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="pdetail-head__text">
        <h2 className="psheet__title" tabIndex={-1} data-place-title="">
          {name}
        </h2>
        {summary && facts ? (
          <>
            <p className={`pdetail-head__hours${facts.label === 'Closed' ? ' pdetail-head__hours--closed' : ''}`}>{facts.hours}</p>
            {/* When it is closed, the hours say so and there is no chance to give. */}
            {summary.keptFor ? (
              <OnlyFor keptFor={summary.keptFor} />
            ) : facts.label === 'Closed' ? null : facts.percent === null ? (
              <p className="pdetail-head__none">No seat estimate</p>
            ) : (
              <p className="pdetail-head__chance" style={{ '--status': statusColor(facts.label) } as CSSProperties}>
                <span className="pdetail-head__pct">{`${facts.percent}%`}</span>
                <span className="pdetail-head__label">{facts.label}</span>
                <span className="pdetail-head__conf">{confidenceText(summary.best.confidence)}</span>
              </p>
            )}
            {error ? (
              <p className="psheet__warn" role="status">
                {error}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** The sheet's body for an open place: its sections, or why there is no data for it. */
export default function PlaceDetail({ summary, at, loading, error, doors, onPick, canPick }: Props) {
  return (
    <div className="pdetail">
      {summary ? (
        <PlaceSections summary={summary} at={at} floorsOpen doors={doors} onPick={onPick} canPick={canPick} />
      ) : (
        <p className={`pnote${error ? ' pnote--error' : ''}`} role="status">
          {liveDataNote(loading, error)}
        </p>
      )}
    </div>
  );
}
