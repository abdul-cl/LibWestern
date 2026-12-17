'use client';

import { SPOTS } from '@/data/spots';
import type { BuildingSummary } from '@/lib/map/buildings';
import { mainSpot } from '@/lib/map/panel';
import { useLazy } from '@/lib/map/useLazy';
import type { Recommendation } from '@/lib/recommend';
import Section from './Section';

function parseRecs(body: unknown): Recommendation[] | null {
  const r = (body as { recommendations?: unknown } | null)?.recommendations;
  return Array.isArray(r) ? (r as Recommendation[]) : null;
}

function Rows({ recs, names }: { recs: Recommendation[]; names: Map<string, string> }) {
  if (recs.length === 0) return <p className="pnote">Nothing better nearby right now</p>;
  return (
    <ul className="recs">
      {recs.map(r => (
        <li key={r.spotId} className="rec">
          <span className="rec__name">{names.get(r.spotId) ?? r.spotId}</span>
          {r.walkMinutes !== null ? <span className="rec__walk">{r.walkMinutes} min walk</span> : null}
          <span className="rec__reason">{r.reason}</span>
        </li>
      ))}
    </ul>
  );
}

function Fetched({ spotId, at, names }: { spotId: string; at: string | null; names: Map<string, string> }) {
  const url = `/api/recommend?from=${encodeURIComponent(spotId)}&limit=3${at ? `&at=${encodeURIComponent(at)}` : ''}`;
  const res = useLazy(url, parseRecs);
  if (res.status === 'loading' || res.status === 'idle') return <p className="pnote">Finding nearby spots…</p>;
  if (res.status === 'error') {
    return (
      <p className="pnote pnote--error">
        Couldn&apos;t load suggestions ({res.message}).{' '}
        <button type="button" className="plink" onClick={res.retry}>
          Retry
        </button>
      </p>
    );
  }
  return <Rows recs={res.data} names={names} />;
}

export default function TryInsteadSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const main = mainSpot(summary);
  const names = new Map<string, string>(SPOTS.map(s => [s.id, s.name]));
  for (const v of summary.views) names.set(v.spot.id, v.spot.name);
  const alts = main.alternatives;
  return (
    <Section title="Try instead">
      {open => (alts && alts.length > 0 ? <Rows recs={alts} names={names} /> : open ? <Fetched spotId={main.spot.id} at={at} names={names} /> : null)}
    </Section>
  );
}
