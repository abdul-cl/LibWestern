import Chance, { Kept } from '@/components/spots/Chance';
import FloorsTable from '@/components/spots/FloorsTable';
import StudyRooms from '@/components/spots/StudyRooms';
import type { Place } from '@/components/spots/places';

/** How much room a building needs: one line when it is closed, two when it has a single spot, else its tables. */
function shape({ open, floors, rooms }: Place): string {
  if (!open) return ' is-closed';
  return floors.length === 1 && rooms === null ? ' is-single' : '';
}

/** One building: its name, best seat chance and hours on a line, then its floors and study rooms. */
export default function PlaceSection({ place }: { place: Place }) {
  const { id, name, hours, open, best, onlyFor, floors, rooms } = place;
  const nameId = `${id}-name`;
  return (
    <section id={id} className={`spots-place${shape(place)}`} aria-labelledby={nameId}>
      <div className="spots-line">
        <h2 id={nameId} className="spots-line__name">
          {name}
        </h2>
        {open && onlyFor ? (
          <p className="spots-line__best">
            <Kept who={onlyFor} />
          </p>
        ) : open ? (
          <p className="spots-line__best">
            <span className="sr-only">Best seat chance </span>
            <Chance percent={best.percent} label={best.label} />
          </p>
        ) : null}
        <p className="spots-line__hours">{hours}</p>
      </div>
      {floors.length > 0 ? <FloorsTable name={name} floors={floors} /> : null}
      {rooms ? <StudyRooms name={name} rooms={rooms} /> : null}
    </section>
  );
}
