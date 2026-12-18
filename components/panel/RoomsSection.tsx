'use client';

import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { formatTime, roomsDate } from '@/lib/map/panel';
import { roomsHint, roomStatusAt, roomTimesAvailable } from '@/lib/map/rooms';
import { viewedAt } from '@/lib/map/time';
import { type Lazy, useLazy } from '@/lib/map/useLazy';
import Section from './Section';

interface RoomsBody {
  liveAvailable: boolean;
  rooms: RoomStatus[];
}

function parseRooms(body: unknown): RoomsBody | null {
  const b = body as { rooms?: unknown; liveAvailable?: unknown } | null;
  if (!Array.isArray(b?.rooms)) return null;
  return { rooms: b.rooms as RoomStatus[], liveAvailable: b.liveAvailable !== false };
}

const BOOKING_PAGE = 'https://calendar.lib.uwo.ca/allspaces';

function roomLine(r: RoomStatus, at: Date): string {
  const s = roomStatusAt(r, at);
  if (s.free) return s.until ? `Free until ${formatTime(s.until)}` : 'Free now';
  return s.next ? `Next free ${formatTime(s.next)}` : 'Booked';
}

function RoomList({ res, at, statusKnown }: { res: Lazy<RoomsBody>; at: Date; statusKnown: boolean }) {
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
  if (!res.data.liveAvailable) {
    return (
      <p className="pnote">
        Live room availability is down right now.{' '}
        <a className="plink" href={BOOKING_PAGE} target="_blank" rel="noreferrer">
          Check the library booking page
        </a>
      </p>
    );
  }
  if (res.data.rooms.length === 0) return <p className="pnote">No rooms listed</p>;
  return (
    <>
      {!statusKnown && <p className="pnote">Room times for earlier today aren&apos;t available.</p>}
      <ul className="rooms">
        {res.data.rooms.map(r => {
          const free = statusKnown && roomStatusAt(r, at).free;
          return (
            <li key={r.eid} className="room">
              <div className="room__main">
                <span className="room__name">{r.name}</span>
                <span className="room__meta">
                  {r.capacity} seats
                  {statusKnown && (
                    <>
                      {' · '}
                      <span className={free ? 'room__free' : undefined}>{roomLine(r, at)}</span>
                    </>
                  )}
                </span>
              </div>
              <a className="room__book" href={r.bookUrl} target="_blank" rel="noreferrer">
                Book
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Bookable study rooms: the summary count right away, the list (statuses at the picked time) fetched when first opened. */
export default function RoomsSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const rooms = summary.rooms;
  const lid = summary.views.find(v => v.spot.kind === 'bookable-room' && v.spot.libcal)?.spot.libcal?.lid;
  // The section starts open, so the list is requested as soon as the panel shows; the hint then counts from that list.
  const res = useLazy(rooms && lid !== undefined ? `/api/rooms?lid=${lid}&date=${roomsDate(at)}` : null, parseRooms);
  if (!rooms || lid === undefined) return null;
  const now = new Date();
  const when = viewedAt(at, now);
  const statusKnown = roomTimesAvailable(when, now);
  const hint = !statusKnown
    ? `${rooms.total} rooms`
    : res.status === 'ready' && res.data.liveAvailable
      ? roomsHint(res.data.rooms, when, at !== null)
      : rooms.liveAvailable
        ? `${rooms.free} of ${rooms.total} free`
        : `${rooms.total} rooms`;
  return (
    <Section title="Study rooms" hint={hint} defaultOpen>
      {open => (open ? <RoomList res={res} at={when} statusKnown={statusKnown} /> : null)}
    </Section>
  );
}
