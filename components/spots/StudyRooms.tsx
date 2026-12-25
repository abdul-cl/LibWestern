import type { Rooms } from '@/components/spots/places';
import { statusColor } from '@/lib/map/theme';

const BOOKING_PAGE = 'https://calendar.lib.uwo.ca/allspaces';
const FREE = { color: statusColor('Lots of space') };

/** A library's bookable rooms, folded away under how many are free. Without live bookings, just the rooms. */
export default function StudyRooms({ name, rooms }: { name: string; rooms: Rooms }) {
  return (
    <details className="spots-rooms">
      <summary>
        <span className="spots-rooms__line">
          <span>
            Study rooms
            <svg className="spots-rooms__chevron" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>{' '}
          <span className="spots-rooms__count">{rooms.count}</span>
        </span>
      </summary>
      {rooms.known ? null : <p className="spots-rooms__note">Live bookings aren&apos;t available for this time.</p>}
      <table className={`spots-table spots-table--rooms${rooms.known ? '' : ' is-unbooked'}`} role="table">
        <caption>{`Study rooms in ${name}`}</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Room
            </th>
            {rooms.known ? (
              <>
                <th role="columnheader" scope="col">
                  Status
                </th>
                <th role="columnheader" scope="col">
                  Hours
                </th>
              </>
            ) : null}
            <th role="columnheader" scope="col">
              Seats
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rooms.rows.map(r => (
            <tr key={r.id} role="row">
              <th role="rowheader" scope="row" className="spots-table__name">
                {r.name}
              </th>
              {rooms.known ? (
                <>
                  <td role="cell" className="spots-table__status" style={r.status === 'Free' ? FREE : undefined}>
                    {r.status}
                  </td>
                  <td role="cell" className="spots-table__hours">
                    {r.hours}
                  </td>
                </>
              ) : null}
              <td role="cell" className="spots-table__seats">
                {r.seats}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="spots-rooms__note">
        <a className="spots-link" href={BOOKING_PAGE} target="_blank" rel="noreferrer">
          Book a room on the Western Libraries site
        </a>
      </p>
    </details>
  );
}
