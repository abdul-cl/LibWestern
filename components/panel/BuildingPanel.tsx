'use client';

import { type PointerEvent, useRef, useState } from 'react';
import { BUILDINGS } from '@/data/buildings';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine, liveDataNote, mainSpot } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';
import BestTimeSection from './BestTimeSection';
import FloorsSection from './FloorsSection';
import RoomsSection from './RoomsSection';
import SpotInfoSection from './SpotInfoSection';
import TryInsteadSection from './TryInsteadSection';
import WhySection from './WhySection';

interface Props {
  buildingId: string;
  summary: BuildingSummary | undefined;
  at: string | null;
  /** /api/spots is still answering the first time for this `at`. */
  loading: boolean;
  /** Why /api/spots has no data, if it failed. */
  error: string | null;
  onClose(): void;
}

const DRAG_CLOSE_PX = 70;

/** Drag handle of the phone bottom sheet: pulling it down closes the panel. */
function useDragClose(onClose: () => void) {
  const start = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  return {
    dy,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        start.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent) => {
        if (start.current !== null) setDy(Math.max(0, e.clientY - start.current));
      },
      onPointerUp: () => {
        if (start.current !== null && dy > DRAG_CLOSE_PX) onClose();
        start.current = null;
        setDy(0);
      },
      onPointerCancel: () => {
        start.current = null;
        setDy(0);
      },
    },
  };
}

export default function BuildingPanel({ buildingId, summary, at, loading, error, onClose }: Props) {
  const drag = useDragClose(onClose);
  const fallback = BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId;
  const best = summary?.best;
  const main = summary ? mainSpot(summary) : null;
  return (
    <aside className="panel" aria-label={`${summary?.name ?? fallback} seat chance`} style={drag.dy ? { transform: `translateY(${drag.dy}px)`, transition: 'none' } : undefined}>
      <div className="panel__handle" aria-hidden="true" {...drag.handlers}>
        <span />
      </div>
      <header className="panel__head">
        <div className="panel__titlerow">
          <h2 className="panel__title">{summary?.name ?? fallback}</h2>
          <button type="button" className="panel__close" onClick={onClose} aria-label="Close panel">
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {summary && best && main ? (
          <>
            <p className="panel__hours">{hoursLine(main.estimate, viewedAt(at, new Date()))}</p>
            <div className="panel__status">
              <span className="badge" style={{ color: statusColor(best.label), borderColor: statusColor(best.label) }}>
                <span className="badge__dot" style={{ background: statusColor(best.label) }} />
                {best.label}
                {best.percent !== null ? ` · ${best.percent}%` : ''}
              </span>
              <span className="panel__conf">Estimate · confidence {best.confidence}</span>
            </div>
          </>
        ) : null}
      </header>
      {summary ? (
        <div className="panel__body">
          {summary.multiFloor ? <FloorsSection summary={summary} /> : null}
          <RoomsSection summary={summary} at={at} />
          <BestTimeSection summary={summary} at={at} />
          <WhySection summary={summary} />
          <TryInsteadSection summary={summary} at={at} />
          <SpotInfoSection summary={summary} />
        </div>
      ) : (
        <div className="panel__body">
          <p className={`pnote panel__pad${error ? ' pnote--error' : ''}`} role="status">
            {liveDataNote(loading, error)}
          </p>
        </div>
      )}
    </aside>
  );
}
