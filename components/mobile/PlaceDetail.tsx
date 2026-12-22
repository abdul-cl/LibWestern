'use client';

import { BUILDINGS } from '@/data/buildings';
import PlaceSections from '@/components/place/PlaceSections';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, liveDataNote, mainSpot } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';

interface Props {
  buildingId: string;
  summary: BuildingSummary | undefined;
  at: string | null;
  /** /api/spots is still answering the first time for this `at`. */
  loading: boolean;
  /** Why /api/spots has no data, if it failed. */
  error: string | null;
  onBack(): void;
  onPick(buildingId: string): void;
  /** Which buildings Try instead may open (the ones on the map). */
  canPick?: (buildingId: string) => boolean;
}

/**
 * The sheet's header for an open place: back to the list, the name (focused on opening), the chance and the hours, and a
 * warning when that chance is from data a failed refresh left behind (with no data at all, the body says why instead).
 */
export function PlaceDetailHeader({ buildingId, summary, at, error, onBack }: Pick<Props, 'buildingId' | 'summary' | 'at' | 'error' | 'onBack'>) {
  const name = summary?.name ?? BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
  const best = summary?.best;
  const main = summary ? mainSpot(summary) : null;
  return (
    <div className="pdetail-head">
      <button type="button" className="pdetail-head__back" onClick={onBack}>
        <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true">
          <path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        All places
      </button>
      <h2 className="psheet__title" tabIndex={-1} data-place-title="">
        {name}
      </h2>
      {summary && best && main ? (
        <>
          <p className="pdetail-head__hours">{hoursLine(main.estimate, viewedAt(at, new Date()), ', ')}</p>
          <div className="popup__status">
            <span className="badge" style={{ color: statusColor(best.label), borderColor: statusColor(best.label) }}>
              <span className="badge__dot" style={{ background: statusColor(best.label) }} />
              {best.label}
              {best.percent !== null ? ` ${Math.round(best.percent)}%` : ''}
            </span>
            <span className="popup__conf">Estimate, confidence {best.confidence}</span>
          </div>
          {error ? (
            <p className="psheet__warn" role="status">
              {error}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** The sheet's body for an open place: its sections, or why there is no data for it. */
export default function PlaceDetail({ summary, at, loading, error, onPick, canPick }: Props) {
  return (
    <div className="pdetail">
      {summary ? (
        <PlaceSections summary={summary} at={at} floorsOpen onPick={onPick} canPick={canPick} />
      ) : (
        <p className={`pnote${error ? ' pnote--error' : ''}`} role="status">
          {liveDataNote(loading, error)}
        </p>
      )}
    </div>
  );
}
