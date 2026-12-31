'use client';

import BookNow from '@/components/place/BookNow';
import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { formatTime } from '@/lib/map/panel';
import { arrangeRooms, type RoomLine, roomsHint } from '@/lib/map/rooms';
import { nameWithin } from '@/lib/names';
import LoadState from './LoadState';
import Section from './Section';
import { type Rooms as RoomsUse, useRooms } from './useRooms';

const BOOKING_PAGE = 'https://calendar.lib.uwo.ca/allspaces';

/** Why there are no room times. */
export const NOT_LISTED = {
  past: "Past room times aren't listed.",
  far: "Western hasn't opened room bookings for this day yet. It does that about two weeks ahead.",
  closed: 'The library is closed, so there are no rooms to book.',
};

/** Who a room is for, when not everyone may book it. */
const onlyForOf = (room: RoomStatus, building: BuildingSummary): string | undefined => building.views.find(v => v.spot.libcal?.eid === room.eid)?.spot.onlyFor;

function Room({ line: { room, time }, building, free }: { line: RoomLine; building: BuildingSummary; free: boolean }) {
  const name = nameWithin(room.name, building);
  const onlyFor = onlyForOf(room, building);
  return (
    <li className={free ? 'room' : 'room room--later'}>
      <span className="room__name">
        {name}{' '}
        <span className="room__seats">
          {room.capacity} seats{onlyFor ? `, only for ${onlyFor}` : null}
        </span>
      </span>
      <span className="room__time">
        <span className="sr-only">free </span>
        {free ? 'until' : 'from'} {formatTime(time)}
      </span>
      <BookNow name={name} url={room.bookUrl} free={free} />
    </li>
  );
}

function RoomList({ rooms, at, building }: { rooms: readonly RoomStatus[]; at: Date; building: BuildingSummary }) {
  const { free, later, booked } = arrangeRooms(rooms, at);
  if (free.length + later.length === 0) return <p className="pnote">No rooms are free for the rest of the day.</p>;
  return (
    <>
      <ul className="rooms">
        {free.map(line => (
          <Room key={line.room.eid} line={line} building={building} free />
        ))}
        {later.map(line => (
          <Room key={line.room.eid} line={line} building={building} free={false} />
        ))}
      </ul>
      {booked > 0 ? (
        <p className="pnote">
          {booked} more {booked === 1 ? 'is' : 'are'} booked for the rest of the day.
        </p>
      ) : null}
    </>
  );
}

/** Said in place of the rooms' times when Western's booking site does not answer. */
export function NoLiveTimes() {
  return (
    <div className="pload">
      <p className="pnote">Live room times aren&apos;t available right now.</p>
      <a className="plink" href={BOOKING_PAGE} target="_blank" rel="noreferrer">
        Book a room on the Western Libraries site
      </a>
    </div>
  );
}

function Rooms({ res, at, building }: { res: RoomsUse['res']; at: Date; building: BuildingSummary }) {
  if (res.status !== 'ready') return <LoadState res={res} what="study rooms" />;
  return res.data.liveAvailable ? <RoomList rooms={res.data.rooms} at={at} building={building} /> : <NoLiveTimes />;
}

/** The library's bookable study rooms as they stand at the time looked at, minute by minute, with links to book them. */
export default function RoomsSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  // Fetched as soon as the place opens, not when the section does, so its closed line can say how many are free.
  const { any, when, times, res } = useRooms(summary, at);
  if (!summary.rooms || !any) return null;
  let hint: string | undefined = `${summary.rooms.total} rooms`;
  // Never summary.rooms' own count: after a time change that is still the old time's for a moment.
  if (res.status === 'loading') hint = undefined;
  else if (times === 'known' && res.status === 'ready' && res.data.liveAvailable) {
    const open = res.data.rooms.filter(r => !r.unlisted && !onlyForOf(r, summary));
    if (open.length > 0) hint = roomsHint(open, when, at !== null);
  }
  return (
    <Section title="Study rooms" hint={hint}>
      {() => (times === 'known' ? <Rooms res={res} at={when} building={summary} /> : <p className="pnote">{NOT_LISTED[times]}</p>)}
    </Section>
  );
}
