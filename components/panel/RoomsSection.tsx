'use client';

import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { formatTime, roomsDate } from '@/lib/map/panel';
import { useLazy } from '@/lib/map/useLazy';
import Section from './Section';

function parseRooms(body: unknown): RoomStatus[] | null {
  const rooms = (body as { rooms?: unknown } | null)?.rooms;
  return Array.isArray(rooms) ? (rooms as RoomStatus[]) : null;
}

function roomLine(r: RoomStatus): string {
  if (r.freeNow) return r.freeUntil ? `Free until ${formatTime(r.freeUntil)}` : 'Free now';
  return r.nextFreeAt ? `Next free ${formatTime(r.nextFreeAt)}` : 'Booked';
}

function RoomList({ lid, at }: { lid: number; at: string | null }) {
  const url = `/api/rooms?lid=${lid}&date=${roomsDate(at)}`;
  const res = useLazy(url, parseRooms);
  if (res.status === 'loading' || res.status === 'idle') return <p className="pnote">Loading rooms…</p>;
  if (res.status === 'error') {
    if (res.httpStatus === 400) return <p className="pnote">Room times aren&apos;t available for that date</p>;
    return (
      <p className="pnote pnote--error">
        Couldn&apos;t load rooms ({res.message}).{' '}
        <button type="button" className="plink" onClick={res.retry}>
          Retry
        </button>
      </p>
    );
  }
  if (res.data.length === 0) return <p className="pnote">No rooms listed</p>;
  return (
    <ul className="rooms">
      {res.data.map(r => (
        <li key={r.eid} className="room">
          <div className="room__main">
            <span className="room__name">{r.name}</span>
            <span className="room__meta">
              {r.capacity} seats · <span className={r.freeNow ? 'room__free' : undefined}>{roomLine(r)}</span>
            </span>
          </div>
          <a className="room__book" href={r.bookUrl} target="_blank" rel="noreferrer">
            Book
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Bookable study rooms: the summary count right away, the list fetched when first opened. */
export default function RoomsSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const rooms = summary.rooms;
  const lid = summary.views.find(v => v.spot.kind === 'bookable-room' && v.spot.libcal)?.spot.libcal?.lid;
  if (!rooms || lid === undefined) return null;
  return (
    <Section title="Study rooms" hint={rooms.liveAvailable ? `${rooms.free} of ${rooms.total} free` : `${rooms.total} rooms`} defaultOpen>
      {open => (open ? <RoomList lid={lid} at={at} /> : null)}
    </Section>
  );
}
