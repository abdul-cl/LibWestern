'use client';

import BookNow from '@/components/place/BookNow';
import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { formatTime, roomsDate } from '@/lib/map/panel';
import { arrangeRooms, type RoomLine, roomsHint, roomTimesAt } from '@/lib/map/rooms';
import { viewedAt } from '@/lib/map/time';
import type { Lazy } from '@/lib/map/useLazy';
import { parseRooms } from '@/lib/map/validate';
import { nameWithin } from '@/lib/names';
import { ROOM_WINDOW_DAYS } from '@/lib/roomWindow';
import LoadState from './LoadState';
import Section from './Section';
import { useMinute } from './useMinute';
import { useSectionData } from './useSectionData';

const BOOKING_PAGE = 'https://calendar.lib.uwo.ca/allspaces';

const NOT_LISTED = {
  past: "Past room times aren't listed.",
  far: `Room times are listed up to ${ROOM_WINDOW_DAYS} days ahead.`,
};

type Answer = NonNullable<ReturnType<typeof parseRooms>>;

function Room({ line: { room, time }, building, free }: { line: RoomLine; building: BuildingSummary; free: boolean }) {
  const name = nameWithin(room.name, building);
  const onlyFor = building.views.find(v => v.spot.libcal?.eid === room.eid)?.spot.onlyFor;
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

function Rooms({ res, at, building }: { res: Lazy<Answer>; at: Date; building: BuildingSummary }) {
  if (res.status !== 'ready') return <LoadState res={res} what="study rooms" />;
  if (res.data.liveAvailable) return <RoomList rooms={res.data.rooms} at={at} building={building} />;
  return (
    <div className="pload">
      <p className="pnote">Live room times aren&apos;t available right now.</p>
      <a className="plink" href={BOOKING_PAGE} target="_blank" rel="noreferrer">
        Book a room on the Western Libraries site
      </a>
    </div>
  );
}

/** The library's bookable study rooms as they stand at the time looked at, minute by minute, with links to book them. */
export default function RoomsSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const now = new Date(useMinute());
  const when = viewedAt(at, now);
  const times = roomTimesAt(when, now);
  const lid = summary.views.find(v => v.spot.kind === 'bookable-room')?.spot.libcal?.lid;
  // Fetched as soon as the place opens, not when the section does, so its closed line can say how many are free.
  const url = lid !== undefined && times === 'known' ? `/api/rooms?lid=${lid}&date=${roomsDate(at, now)}` : null;
  const res = useSectionData(url, parseRooms, true);

  if (!summary.rooms || lid === undefined) return null;
  let hint: string | undefined = `${summary.rooms.total} rooms`;
  // Never summary.rooms' own count: after a time change that is still the old time's for a moment.
  if (res.status === 'loading') hint = undefined;
  else if (res.status === 'ready' && res.data.liveAvailable) hint = roomsHint(res.data.rooms, when, at !== null);
  return (
    <Section title="Study rooms" hint={hint}>
      {() => (times === 'known' ? <Rooms res={res} at={when} building={summary} /> : <p className="pnote">{NOT_LISTED[times]}</p>)}
    </Section>
  );
}
