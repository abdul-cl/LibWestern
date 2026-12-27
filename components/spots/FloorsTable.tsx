import BookNow from '@/components/place/BookNow';
import Chance, { Kept } from '@/components/spots/Chance';
import type { FloorRow } from '@/components/spots/places';

/**
 * A building's floors, or its one spot. Facts a row shares with the one above stay in its cells but show only once (see
 * spots.css). The table roles are written out because the styles lay the rows out as grids, and some browsers then stop
 * reading them as a table.
 */
export default function FloorsTable({ name, floors }: { name: string; floors: readonly FloorRow[] }) {
  return (
    <table className="spots-table spots-table--floors" role="table">
      <caption>{`Floors in ${name}`}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">
            Floor
          </th>
          <th role="columnheader" scope="col">
            Seat chance
          </th>
          <th role="columnheader" scope="col">
            How sure
          </th>
          <th role="columnheader" scope="col">
            Why
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {floors.map(f => (
          <tr key={f.id} role="row" className={f.kept ? 'is-kept' : f.bookAt ? 'is-booked' : f.same ? 'is-same' : undefined}>
            <th role="rowheader" scope="row" className="spots-table__name">
              {f.floor}
              {f.spot === null ? null : <span className="spots-table__own">{`, ${f.spot}`}</span>}
              {f.onlyFor && !f.kept ? <span className="spots-table__only"> Only for {f.onlyFor}</span> : null}
            </th>
            <td role="cell" className="spots-table__chance">
              {f.onlyFor && f.kept ? <Kept who={f.onlyFor} /> : f.bookAt ? <BookNow name={f.spot ?? f.floor} url={f.bookAt} free /> : <Chance percent={f.percent} label={f.label} />}
            </td>
            <td role="cell" className="spots-table__estimate">
              {f.estimate}
            </td>
            <td role="cell" className="spots-table__why">
              {f.why}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
