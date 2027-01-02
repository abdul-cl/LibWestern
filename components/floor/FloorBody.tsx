'use client';

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import { NoLiveTimes, NOT_LISTED } from '@/components/panel/RoomsSection';
import Section from '@/components/panel/Section';
import BookNow from '@/components/place/BookNow';
import Lock from '@/components/study/Lock';
import ThatsMe from '@/components/study/ThatsMe';
import { shownChance } from '@/lib/estimate/chance';
import { HEAT_GRADIENT, heatColor, ROOM_COLORS } from '@/lib/floors/colors';
import { areaFacts, areaRows, BASIS_WORDS, floorTitle } from '@/lib/floors/describe';
import { areaKey, type FloorNow, type FloorRoom, roomKey } from '@/lib/floors/now';
import { ROOM_KEY, roomWords } from '@/lib/floors/rooms';
import type { FloorPlan, PlanArea } from '@/lib/floors/types';
import { formatTime, whenWords } from '@/lib/map/panel';
import { atBounds, wallText } from '@/lib/map/time';
import { nameWithin } from '@/lib/names';
import { fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Estimate } from '@/lib/types';
import { type FloorFocus, useLit, usePicked } from './focus';
import type { FloorView } from './useFloor';

const HOUR_MS = 60 * 60_000;
const dayName = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'long' });

const isHall = (area: PlanArea) => area.seating === 'lecture';
/** There is nothing on the floor but a lecture hall. */
const onlyHall = (plan: FloorPlan) => plan.areas.every(isHall);

/** Said right beside the plan of a floor that nobody has published one of, not only under how it is worked out. */
const Sketch = () => <p className="pnote fsketch">A sketch: there is no full public plan of this floor, so where things stand is a guess.</p>;

/** What the floor's own number is for: all of it or, where there are several places on it, the best of them. */
function numberFor({ building, floor }: FloorView): string {
  const here = building.views.filter(v => floor.spotIds.includes(v.spot.id) && v.spot.kind !== 'bookable-room');
  const best = here.find(v => v.estimate === floor.estimate);
  if (here.length < 2 || !best) return 'the floor as a whole';
  // Some have no name but the floor's: "Social Science 2nd Floor".
  const unnamed = best.spot.name.toLowerCase().endsWith(floorTitle(floor.floor).toLowerCase());
  return unnamed ? 'the best place on this floor' : `${nameWithin(best.spot.name, building)}, the best place on this floor`;
}

/** What the colours on the plan mean, and what the floor's own number (`percent`) is for. Study rooms without times have no colours to explain: `noTimes` says why. */
function Key({ plan, percent, whose, rooms, noTimes }: { plan: FloorPlan; percent: number | null; whose: string; rooms: boolean; noTimes: string | null }) {
  const hall = onlyHall(plan);
  return (
    <div className="fkey">
      <p className="fkey__says">{hall ? 'The chance that no class is on' : 'The chance of a free seat within a few steps'}</p>
      <div className="fkey__ramp" style={{ background: HEAT_GRADIENT }} aria-hidden="true" />
      <p className="fkey__ends">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </p>
      {hall || percent === null ? null : <p className="pnote fkey__floor">The {percent}% above is for {whose}.</p>}
      {rooms && noTimes ? <p className="pnote fkey__none">The study rooms have no colours. {noTimes}</p> : null}
      {rooms && !noTimes ? (
        <ul className="fkey__rooms" aria-label="Study rooms on the plan">
          {ROOM_KEY.map(([state, words]) => (
            <li key={state} style={{ '--mark': ROOM_COLORS[state] } as CSSProperties}>
              {words}
            </li>
          ))}
        </ul>
      ) : null}
      {plan.basis === 'sketch' ? <Sketch /> : null}
    </div>
  );
}

/** While a floor is closed there is no heat to show, but a busier time is one press away. */
function Closed({ estimate: { opensAt }, sketch, onAt }: { estimate: Estimate; sketch: boolean; onAt(at: string): void }) {
  const opens = opensAt ? torontoParts(new Date(opensAt)) : null;
  // Some hours after it opens, or at noon for what opens in the night.
  const later = opens && (opens.minutes < 6 * 60 ? fromTorontoLocal(`${opens.dateISO} 12:00`) : new Date(Date.parse(opensAt!) + 3 * HOUR_MS));
  return (
    <div className="fclosed">
      <p className="pnote">It is closed at this time, so the plan shows where the seats are, but no colours.</p>
      {later && wallText(later) <= atBounds(new Date()).max ? (
        <button type="button" className="btn" onClick={() => onAt(wallText(later))}>
          See {dayName.format(later)} at {formatTime(later.toISOString())}
        </button>
      ) : null}
      {sketch ? <Sketch /> : null}
    </div>
  );
}

/** Nothing on the floor is for the person looking, which its header says. */
const Kept = ({ sketch }: { sketch: boolean }) => (
  <div className="fclosed">
    <p className="pnote">These seats aren&apos;t for everyone, so the plan shows where they are, but no colours.</p>
    {sketch ? <Sketch /> : null}
  </div>
);

interface LineProps {
  id: string;
  focus: FloorFocus;
  /** The colour it has on the plan. */
  mark?: string;
  /** It scrolls into sight when its place on the plan is picked. */
  follows: boolean;
  children: ReactNode;
  /** Something beside the button. */
  extra?: ReactNode;
}

/** One line of a list that goes with the plan: pointing at it, or picking it, shows where it is. */
function Line({ id, focus, mark, follows, children, extra }: LineProps) {
  const lit = useLit(focus) === id;
  const picked = usePicked(focus) === id;
  const line = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (picked && follows) line.current?.scrollIntoView({ block: 'nearest' });
  }, [picked, follows]);
  return (
    <li
      ref={line}
      className="fline"
      data-lit={lit || undefined}
      style={mark ? ({ '--mark': mark } as CSSProperties) : undefined}
      onPointerEnter={e => e.pointerType !== 'touch' && focus.point(id)}
      onPointerLeave={() => focus.point(null)}
    >
      <button
        type="button"
        className="fline__pick"
        aria-pressed={picked}
        onClick={() => focus.pick(picked ? null : id)}
        onFocus={e => e.target.matches(':focus-visible') && focus.point(id)}
        onBlur={() => focus.point(null)}
      >
        {children}
      </button>
      {extra}
    </li>
  );
}

function Areas({ view: { floor, rooms }, now: { plan, chances, limits, closed }, focus, follows }: { view: FloorView; now: FloorNow; focus: FloorFocus; follows: boolean }) {
  const rows = areaRows(plan, chances).map(row => ({ ...row, limit: limits.get(row.area.id) }));
  // Where all of the floor is for the same people, that is said once: here, or at the top if this isn't one of them.
  const who = rows[0]?.limit?.who;
  const same = who !== undefined && rows.every(r => r.limit?.who === who);
  const list = (
    <ul className="flines">
      {rows.map(({ area, chance, limit }, i) => {
        const locked = limit !== undefined && !limit.mine;
        const shut = closed.get(area.id);
        // Said once for all the places kept for the same people, and at the top already where nothing on the floor is for this one.
        const asked = floor.keptFor || rows.findIndex(r => r.limit?.who === limit?.who) < i;
        return (
          <Line
            key={area.id}
            id={areaKey(area.id)}
            focus={focus}
            follows={follows}
            mark={chance === null ? undefined : heatColor(chance)}
            extra={locked ? (asked ? null : <ThatsMe {...limit} />) : limit?.bookAt ? <BookNow name={area.name} url={limit.bookAt} free={!shut} /> : null}
          >
            <span className="fline__name">{area.name}</span>
            {locked ? <Lock /> : shut ? <span className="fline__closed">Closed</span> : chance === null ? null : <span className="fline__pct">{shownChance(chance)}%</span>}
            <span className="fline__facts">
              {shut?.opensAt ? `Opens ${whenWords(shut.opensAt, rooms.when)}. ` : null}
              {limit && !same ? `Only for ${limit.who}. ` : null}
              {areaFacts(area, plan)}
              {area.note ? `. ${area.note}` : null}
            </span>
          </Line>
        );
      })}
    </ul>
  );
  if (!same || floor.keptFor) return list;
  return (
    <>
      <p className="pnote">Only for {who}.</p>
      {list}
    </>
  );
}

const STATES: readonly FloorRoom['state'][] = ['free', 'soon', 'busy', 'closed', 'unknown'];

/** Free rooms first, those that stay free longest at the top, then by how soon they are free. */
function arrange(rooms: readonly FloorRoom[]): FloorRoom[] {
  const time = (r: FloorRoom) => (r.time ? Date.parse(r.time) : Infinity);
  return [...rooms].sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || (a.state === 'free' ? time(b) - time(a) : time(a) - time(b)));
}

/** The floor's study rooms, as they stand. `told`: why they have no times is said already. */
function StudyRooms({ view: { rooms: live }, now, focus, follows, told }: { view: FloorView; now: FloorNow; focus: FloorFocus; follows: boolean; told: boolean }) {
  const unplaced = now.rooms.filter(r => now.plan.rooms.find(p => p.eid === r.eid)?.approx).map(r => r.short);
  return (
    <>
      <ul className="flines">
        {arrange(now.rooms).map(room => (
          <Line key={room.eid} id={roomKey(room.eid)} focus={focus} follows={follows} mark={ROOM_COLORS[room.state]} extra={room.bookUrl ? <BookNow name={room.name} url={room.bookUrl} free={room.state === 'free'} /> : null}>
            <span className="fline__name">{room.name}</span>
            <span className="fline__facts">
              {[roomWords(room), `${room.seats} seats`, room.onlyFor ? `only for ${room.onlyFor}` : null].filter(Boolean).join(', ')}
            </span>
          </Line>
        ))}
      </ul>
      {live.times !== 'known' ? (told ? null : <p className="pnote">{NOT_LISTED[live.times]}</p>) : live.res.status === 'error' || (live.res.status === 'ready' && !live.res.data.liveAvailable) ? <NoLiveTimes /> : null}
      {unplaced.length ? (
        <p className="pnote">
          Where exactly on this floor {unplaced.length === 1 ? `${unplaced[0]} is` : `${unplaced.slice(0, -1).join(', ')} and ${unplaced.at(-1)} are`} isn&apos;t published.
        </p>
      ) : null}
    </>
  );
}

function About({ plan }: { plan: FloorPlan }) {
  return (
    <div className="fabout">
      {onlyHall(plan) ? null : (
        <>
          <p>Nobody counts these seats live, so this is an estimate. It starts from how full the floor usually is at this hour, then seats people the way counts in Weldon and other university libraries found they choose: by a window, with an outlet and on their own first, on a bench in a hallway last.</p>
          <p>Each colour is the chance that a seat is free within a few steps of that spot. The number at the top stands for many seats at once, so some parts are better and some are worse.</p>
        </>
      )}
      {plan.areas.some(isHall) ? <p>A class takes all of a lecture hall, so the whole hall has one number. It goes by the hall&apos;s classes in Western&apos;s room calendar or, on days they aren&apos;t known for, by how often big halls have one at this hour.</p> : null}
      <p>{BASIS_WORDS[plan.basis]}</p>
      <p>Drawn from:</p>
      <ul>
        {plan.sources.map(({ name, url }) => (
          <li key={name}>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
            ) : (
              name
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  view: FloorView;
  focus: FloorFocus;
  /** Looks at another time. */
  onAt(at: string): void;
  /** What is picked on the plan scrolls into sight here. (Not on a phone, where that would move the sheet.) */
  follows?: boolean;
}

/** What goes with an open floor's plan: what its colours mean, where to look for a seat, its study rooms, and how it is worked out. */
export default function FloorBody({ view, focus, onAt, follows = false }: Props) {
  const { floor, plans, now, rooms } = view;
  if (!now)
    return (
      <div className="fwait" role="status">
        {plans.status === 'error' ? (
          <>
            <p className="pnote pnote--error">Couldn&apos;t load the floor plan. Check your connection.</p>
            <button type="button" className="plink" onClick={plans.retry}>
              Try again
            </button>
          </>
        ) : (
          <p className="pnote pload__wait">Loading the floor plan</p>
        )}
      </div>
    );
  const closed = floor.estimate.status === 'closed';
  const sketch = now.plan.basis === 'sketch';
  const keyed = !floor.keptFor && !closed && !floor.bookAt;
  return (
    <>
      {floor.keptFor ? (
        <Kept sketch={sketch} />
      ) : closed ? (
        <Closed estimate={floor.estimate} sketch={sketch} onAt={onAt} />
      ) : floor.bookAt ? (
        sketch && (
          <div className="fclosed">
            <Sketch />
          </div>
        )
      ) : (
        <Key plan={now.plan} percent={floor.estimate.percent} whose={numberFor(view)} rooms={now.rooms.length > 0} noTimes={rooms.times === 'known' ? null : NOT_LISTED[rooms.times]} />
      )}
      <Section title={closed || floor.keptFor ? 'Seats on this floor' : floor.bookAt ? 'Rooms to book' : 'Where to look'} defaultOpen>
        {() => <Areas view={view} now={now} focus={focus} follows={follows} />}
      </Section>
      {now.rooms.length ? (
        <Section title="Study rooms" hint={`${now.rooms.length} on this floor`} defaultOpen>
          {() => <StudyRooms view={view} now={now} focus={focus} follows={follows} told={keyed} />}
        </Section>
      ) : null}
      <Section title="How this is worked out">{() => <About plan={now.plan} />}</Section>
    </>
  );
}
