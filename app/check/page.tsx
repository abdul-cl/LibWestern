import Link from 'next/link';
import { parseAt } from '@/lib/api/params';
import { asciiSpaces } from '@/lib/recommend';
import { getSpotsView, type SpotView } from '@/lib/service';

export const dynamic = 'force-dynamic';

const TZ = 'America/Toronto';
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' });
const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });

/** "5:00 PM", or "Fri, Dec 18, 8:00 AM" when the day differs from the viewed day. */
function when(iso: string, at: Date): string {
  const d = new Date(iso);
  const t = timeFmt.format(d);
  const s = dateKey.format(d) === dateKey.format(at) ? t : `${dayFmt.format(d)}, ${t}`;
  return asciiSpaces(s);
}

function hoursCell(v: SpotView, at: Date): string {
  const e = v.estimate;
  if (e.status === 'open') return e.closesAt ? `open until ${when(e.closesAt, at)}` : 'open';
  if (e.status === 'closed') return e.opensAt ? `opens ${when(e.opensAt, at)}` : 'closed';
  return 'hours unknown';
}

export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string | string[] }> }) {
  const raw = (await searchParams).at;
  const rawAt = Array.isArray(raw) ? raw[0] : raw;
  const now = new Date();
  const parsed = parseAt(rawAt ?? null, now);
  const at = parsed.ok ? parsed.at : now;
  const views = await getSpotsView(at);

  const groups = new Map<string, { name: string; rows: SpotView[] }>();
  for (const v of views) {
    const g = groups.get(v.building.id) ?? { name: v.building.name, rows: [] };
    g.rows.push(v);
    groups.set(v.building.id, g);
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 16, fontSize: 14 }}>
      <h1>LibWestern data check</h1>
      <p>
        Plain table to eyeball the estimates. Showing: <strong>{asciiSpaces(`${dayFmt.format(at)}, ${timeFmt.format(at)}`)}</strong> (Toronto time).
      </p>
      <form method="get">
        <label>
          Time (Toronto): <input type="datetime-local" name="at" defaultValue={rawAt && parsed.ok && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(rawAt) ? rawAt : ""} />
        </label>{' '}
        <button type="submit">Show</button> <Link href="/check">Now</Link>
      </form>
      {!parsed.ok && <p style={{ color: 'crimson' }}>{parsed.error} (showing now instead)</p>}
      {[...groups.values()].map(g => (
        <section key={g.name}>
          <h2>{g.name}</h2>
          <table border={1} cellPadding={4} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>Name</th><th>Kind</th><th>Chance</th><th>Label</th><th>Confidence</th><th>Why</th><th>Rooms free/total</th><th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {[...g.rows].sort((a, b) => (a.spot.level ?? 0) - (b.spot.level ?? 0)).map(v => (
                <tr key={v.spot.id}>
                  <td>{v.spot.name}</td>
                  <td>{v.spot.kind}</td>
                  <td>{v.estimate.percent === null ? '—' : `${v.estimate.percent}%`}</td>
                  <td>{v.estimate.label}</td>
                  <td>{v.estimate.confidence}</td>
                  <td>{v.estimate.why.join('; ')}</td>
                  <td>
                    {v.rooms ? `${v.rooms.free}/${v.rooms.total} (${v.rooms.liveAvailable ? 'live' : 'live data unavailable'})` : ''}
                  </td>
                  <td>{hoursCell(v, at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
