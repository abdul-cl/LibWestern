import type { FloorDoors } from '@/components/floor/useFloor';
import { floorTitle } from '@/lib/floors/describe';
import type { BuildingSummary } from '@/lib/map/buildings';

/** For a place that is all on one floor: opens the plan of it. */
export default function PlanLink({ summary: { best, floors, keptFor }, doors }: { summary: BuildingSummary; doors: FloorDoors }) {
  const { floor } = floors[0];
  return (
    <div className="psec">
      <button type="button" className="psec__btn" data-floor={floor} onClick={() => doors.open(floor)}>
        <span>{floorTitle(floor)}</span>
        <span className="psec__hint">{keptFor || best.percent === null ? 'Where the seats are' : 'Where a seat is likely'}</span>
        <svg className="psec__chev" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M4.5 2.5 8 6 4.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
