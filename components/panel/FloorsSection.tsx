import type { CSSProperties } from 'react';
import { usePointed } from '@/components/floor/focus';
import type { FloorDoors } from '@/components/floor/useFloor';
import Lock from '@/components/study/Lock';
import { floorTitle } from '@/lib/floors/describe';
import { type BuildingSummary, floorLabel, type FloorSummary } from '@/lib/map/buildings';
import { statusColor } from '@/lib/map/theme';
import Section from './Section';

interface Props {
  summary: BuildingSummary;
  defaultOpen?: boolean;
  /** Makes each floor a button that opens its plan. */
  doors?: FloorDoors | null;
}

/** One line per floor, top floor first: its name, the seat chance as a bar and a figure, and what that means. */
export default function FloorsSection({ summary, defaultOpen = false, doors }: Props) {
  const floors = [...summary.floors].reverse();
  const closed = floors.every(f => f.estimate.status === 'closed');
  return (
    <Section title="Floors" defaultOpen={defaultOpen}>
      {() =>
        closed && !doors ? (
          <p className="pnote">All {floors.length} floors are closed.</p>
        ) : (
          <>
            <ul className="floors">
              {floors.map(f => (
                <li key={f.floor}>{doors ? <FloorDoor floor={f} doors={doors} /> : <Row floor={f} />}</li>
              ))}
            </ul>
            {doors ? <p className="pnote">Open a floor to see where on it a seat is likely to be free.</p> : null}
          </>
        )
      }
    </Section>
  );
}

const statusOf = (floor: FloorSummary) => ({ 'data-status': floorLabel(floor), style: { '--status': statusColor(floorLabel(floor)) } as CSSProperties });

/** What its line says at the end. */
const labelOf = ({ estimate, bookAt }: FloorSummary) => (bookAt && estimate.label !== 'Closed' ? 'Rooms to book' : estimate.label);

function Facts({ floor: summary }: { floor: FloorSummary }) {
  const { floor, estimate, keptFor } = summary;
  const { percent } = estimate;
  if (keptFor)
    return (
      <>
        <span>{floor}</span>
        <span className="floor__kept">
          <Lock />
          Only for {keptFor.who}
        </span>
      </>
    );
  return (
    <>
      <span>{floor}</span>
      <span className="floor__bar" aria-hidden="true">
        {percent === null ? null : <span style={{ width: `${percent}%` }} />}
      </span>
      <span className="floor__pct">{percent === null ? null : `${percent}%`}</span>
      <span className="floor__label">{labelOf(summary)}</span>
    </>
  );
}

const Row = ({ floor }: { floor: FloorSummary }) => (
  <div className="floor" {...statusOf(floor)}>
    <Facts floor={floor} />
  </div>
);

/** A floor that opens. It lights up on the building when it is pointed at here, and here when it is pointed at there. */
function FloorDoor({ floor, doors: { focus, open } }: { floor: FloorSummary; doors: FloorDoors }) {
  const lit = usePointed(focus) === floor.floor;
  const { percent } = floor.estimate;
  const says = floor.keptFor ? `only for ${floor.keptFor.who}` : `${percent === null ? '' : `${percent}% `}${labelOf(floor)}`;
  return (
    <button
      type="button"
      className="floor floor--door"
      aria-label={`${floorTitle(floor.floor)}, ${says}`}
      data-floor={floor.floor}
      data-lit={lit || undefined}
      {...statusOf(floor)}
      onClick={() => open(floor.floor)}
      onPointerEnter={e => e.pointerType !== 'touch' && focus.point(floor.floor)}
      onPointerLeave={() => focus.point(null)}
      onFocus={e => e.target.matches(':focus-visible') && focus.point(floor.floor)}
      onBlur={() => focus.point(null)}
    >
      <Facts floor={floor} />
      <svg className="floor__go" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <path d="M4.5 2.5 8 6 4.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
