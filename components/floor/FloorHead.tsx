'use client';

import { type CSSProperties, type Ref, useLayoutEffect, useRef } from 'react';
import { useMinute } from '@/components/panel/useMinute';
import OnlyFor from '@/components/study/OnlyFor';
import { confidenceText } from '@/lib/confidence';
import { floorTitle } from '@/lib/floors/describe';
import { floorLabel } from '@/lib/map/buildings';
import { hoursLine } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { viewedAt } from '@/lib/map/time';
import { displayName } from '@/lib/names';
import type { FloorView } from './useFloor';

interface Props {
  view: FloorView;
  viewsAt: string | null;
  /** Another floor of the same building. */
  onFloor(floor: string): void;
  /** Back to the building. */
  onBack(): void;
  title?: Ref<HTMLHeadingElement>;
  titleId?: string;
}

/** The top of an open floor: back to its building, its name, hours and seat chance, and the building's other floors. */
export default function FloorHead({ view: { building, floor }, viewsAt, onFloor, onBack, title, titleId }: Props) {
  const { estimate, keptFor, bookAt } = floor;
  const hours = hoursLine(floor.hours, viewedAt(viewsAt, new Date(useMinute())));
  const name = displayName(building);
  // Where the strip of floors is too narrow for them all, the open one is brought into it.
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = strip.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && tab) el.scrollLeft = tab.offsetLeft - el.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [floor.floor]);
  return (
    <div className="fhead">
      <button type="button" className="fhead__back" onClick={onBack} aria-label={`Back to ${name}`}>
        <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true">
          <path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {name}
      </button>
      <h2 ref={title} id={titleId} className="fhead__title" tabIndex={-1} data-place-title="">
        {floorTitle(floor.floor)}
      </h2>
      <p className={estimate.status === 'closed' ? 'fhead__hours fhead__hours--closed' : 'fhead__hours'}>{hours}</p>
      {keptFor ? (
        <OnlyFor keptFor={keptFor} />
      ) : estimate.status === 'closed' ? null : bookAt ? (
        <p className="fhead__none">These rooms have to be booked.</p>
      ) : estimate.percent === null ? (
        <p className="fhead__none">No seat estimate</p>
      ) : (
        <p className="fhead__chance" style={{ '--status': statusColor(estimate.label) } as CSSProperties}>
          <span className="fhead__pct">{estimate.percent}%</span>
          <span className="fhead__label">{estimate.label}</span>
          <span className="fhead__sure">{confidenceText(estimate.confidence)}</span>
        </p>
      )}
      {building.multiFloor ? (
        <div ref={strip} className="ftabs" role="group" aria-label={`Floors of ${name}`}>
          {building.floors.map(f => (
            <button
              key={f.floor}
              type="button"
              className="ftab"
              aria-current={f.floor === floor.floor || undefined}
              style={{ '--status': statusColor(floorLabel(f)) } as CSSProperties}
              onClick={() => onFloor(f.floor)}
            >
              {f.floor}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
