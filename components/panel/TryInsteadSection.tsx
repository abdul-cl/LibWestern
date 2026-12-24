'use client';

import { MAP_ALIASES } from '@/data/campus-overrides';
import type { BuildingSummary } from '@/lib/map/buildings';
import { mainSpot } from '@/lib/map/panel';
import type { Lazy } from '@/lib/map/useLazy';
import { parseRecommendations } from '@/lib/map/validate';
import type { Recommendation } from '@/lib/recommend';
import LoadState from './LoadState';
import Section from './Section';
import { useSectionData } from './useSectionData';

const SHOWN = 3;

interface Choice {
  /** Opens the place's building. Rows stay plain text without it. */
  onPick?: (buildingId: string) => void;
  /** Whether a building can be opened (it is on the map). Every building can when absent. */
  canPick?: (buildingId: string) => boolean;
}

const onMap = (buildingId: string): string => MAP_ALIASES[buildingId] ?? buildingId;

function Place({ rec, onPick, canPick }: { rec: Recommendation } & Choice) {
  const walk = rec.walkMinutes === null ? null : `${rec.walkMinutes} min walk`;
  const reasons = rec.reasons.join(', ');
  const why = `${reasons.charAt(0).toUpperCase()}${reasons.slice(1)}`;
  const text = (
    <>
      <span className="rec__name">{rec.name}</span>
      {walk ? <span className="rec__walk">{walk}</span> : null}
      <span className="rec__why">{why}</span>
    </>
  );
  const building = onMap(rec.buildingId);
  if (!onPick || (canPick && !canPick(building))) return <div className="rec">{text}</div>;
  return (
    <button type="button" className="rec rec__btn" aria-label={[rec.name, walk, why].filter(Boolean).join(', ')} onClick={() => onPick(building)}>
      {text}
    </button>
  );
}

function Places({ summary, at, open, ...choice }: { summary: BuildingSummary; at: string | null; open: boolean } & Choice) {
  // A packed place comes with its alternatives; for any other they are fetched.
  const { spot, alternatives } = mainSpot(summary);
  const given = alternatives && alternatives.length > 0 ? alternatives : null;
  // One more than shown, as the map may hold one of them in this same building.
  const url = `/api/recommend?from=${encodeURIComponent(spot.id)}&elsewhere=true&limit=${SHOWN + 1}${at ? `&at=${encodeURIComponent(at)}` : ''}`;
  const fetched = useSectionData(given ? null : url, parseRecommendations, open);
  const res: Lazy<Recommendation[]> = given ? { status: 'ready', data: given } : fetched;
  if (res.status !== 'ready') return <LoadState res={res} what="other spots" />;
  const recs = res.data.filter(r => onMap(r.buildingId) !== summary.buildingId).slice(0, SHOWN);
  if (recs.length === 0) return <p className="pnote">Nowhere else has much space at this time.</p>;
  return (
    <ul className="recs">
      {recs.map(rec => (
        <li key={rec.spotId}>
          <Place rec={rec} {...choice} />
        </li>
      ))}
    </ul>
  );
}

/** Other buildings with space: the place, the walk and why. */
export default function TryInsteadSection({ summary, at, onPick, canPick }: { summary: BuildingSummary; at: string | null } & Choice) {
  return <Section title="Try instead">{open => <Places summary={summary} at={at} open={open} onPick={onPick} canPick={canPick} />}</Section>;
}
