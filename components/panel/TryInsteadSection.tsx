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

const BUILDING_OF = new Map<string, string>(SPOTS.map(s => [s.id, s.buildingId]));

interface Pick {
  /** Opens the recommended spot's building. Rows stay plain text without it. */
  onPick?: (buildingId: string) => void;
  /** Whether a building can be opened (it is on the map). Every building can when absent. */
  canPick?: (buildingId: string) => boolean;
}

function Rows({ recs, names, onPick, canPick }: { recs: Recommendation[]; names: Map<string, string> } & Pick) {
  if (recs.length === 0) return <p className="pnote">Nothing better nearby right now</p>;
  return (
    <ul className="recs">
      {recs.map(r => {
        const body = (
          <>
            <span className="rec__name">{names.get(r.spotId) ?? r.spotId}</span>
            {r.walkMinutes !== null ? <span className="rec__walk">{r.walkMinutes} min walk</span> : null}
            <span className="rec__reason">{r.reason}</span>
          </>
        );
        const building = BUILDING_OF.get(r.spotId);
        const pickable = onPick !== undefined && building !== undefined && (canPick ? canPick(building) : true);
        return (
          <li key={r.spotId} className="rec">
            {pickable ? (
              <button type="button" className="rec__btn" onClick={() => onPick(building)}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Fetched({ spotId, at, names, onPick, canPick }: { spotId: string; at: string | null; names: Map<string, string> } & Pick) {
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
  return <Rows recs={res.data} names={names} onPick={onPick} canPick={canPick} />;
}

export default function TryInsteadSection({ summary, at, onPick, canPick }: { summary: BuildingSummary; at: string | null } & Pick) {
  const main = mainSpot(summary);
  const names = new Map<string, string>(SPOTS.map(s => [s.id, s.name]));
  for (const v of summary.views) names.set(v.spot.id, v.spot.name);
  const alts = main.alternatives;
  return (
    <Section title="Try instead">
      {open => (alts && alts.length > 0 ? <Rows recs={alts} names={names} onPick={onPick} canPick={canPick} /> : open ? <Fetched spotId={main.spot.id} at={at} names={names} onPick={onPick} canPick={canPick} /> : null)}
    </Section>
  );
}
