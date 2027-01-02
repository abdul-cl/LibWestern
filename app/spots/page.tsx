import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { loadPlaces } from '@/app/spots/load';
import { spotsHref } from '@/components/spots/href';
import PlaceSection from '@/components/spots/PlaceSection';
import SpotsShell from '@/components/spots/SpotsShell';
import TimeForm from '@/components/spots/TimeForm';
import { ME_COOKIE, meText, readMe } from '@/lib/access';
import { parseAt } from '@/lib/api/params';
import { ALL_CLOSED_NOTE } from '@/lib/map/buildings';
import { HEIGHTS_CREDIT, HEIGHTS_LICENCE, MAP_CREDIT, MAP_LICENCE } from '@/lib/map/credits';
import { formatTime } from '@/lib/map/panel';
import { atBounds, wallText } from '@/lib/map/time';

export const metadata: Metadata = {
  title: 'Every study spot',
  description: 'Every study spot at Western University, with the estimated chance of finding a seat, opening hours and free study rooms.',
};

// There is no loading.tsx on purpose: content behind one is streamed in and revealed by script, and this page has to
// work without any.
export const dynamic = 'force-dynamic';

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric' });

export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string | string[] }> }) {
  const raw = (await searchParams).at;
  const asked = (Array.isArray(raw) ? raw[0] : raw) || null;
  const now = new Date();
  const parsed = parseAt(asked, now);
  const picked = parsed.ok ? asked : null;
  const at = parsed.ok ? parsed.at : now;
  const me = readMe((await cookies()).get(ME_COOKIE)?.value ?? '');
  const places = await loadPlaces(at, me);

  return (
    <SpotsShell at={picked} studies={meText(me)}>
      <main className="spots">
        <h1 className="spots__title">Every study spot</h1>
        <p className="spots__lead">Each percentage is an estimate of how likely you are to find a seat, not a count of empty chairs.</p>
        <noscript>
          <TimeForm value={wallText(at)} {...atBounds(now)} />
        </noscript>
        {parsed.ok ? null : (
          <p className="spots__note">
            That time is out of range, so this shows right now. Pick a time from yesterday to 30 days ahead.
          </p>
        )}
        {places ? (
          <>
            {/* A status, so a newly picked time is read out once its numbers are here. */}
            <p className="spots__when" role="status">
              {picked === null ? 'Seat chances right now, ' : 'Seat chances for '}
              <span className="spots__date">{`${dayFormat.format(at)} at ${formatTime(at.toISOString())}`}</span>
            </p>
            {places.some(p => p.open) ? null : (
              <p className="spots__note">{ALL_CLOSED_NOTE}</p>
            )}
            {places.map(p => (
              <PlaceSection key={p.id} place={p} />
            ))}
          </>
        ) : (
          <p className="spots__note">
            Seat estimates aren&apos;t loading right now.{' '}
            <a className="spots-link" href={spotsHref(picked)}>
              Try again
            </a>
          </p>
        )}
      </main>
      <footer className="spots-foot">
        <p>LibWestern is a student project and isn&apos;t affiliated with Western University.</p>
        <Link href="/" className="spots-link">
          Back to the map
        </Link>
        <p className="spots-foot__credit">
          Map data{' '}
          <a href={MAP_LICENCE} className="spots-link">
            {MAP_CREDIT}
          </a>
          .{' '}
          <a href={HEIGHTS_LICENCE} className="spots-link">
            {HEIGHTS_CREDIT}
          </a>
        </p>
      </footer>
    </SpotsShell>
  );
}
