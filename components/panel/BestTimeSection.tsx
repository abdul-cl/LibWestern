'use client';

import type { BuildingSummary } from '@/lib/map/buildings';
import { headlineSpot } from '@/lib/map/panel';
import { statusColor } from '@/lib/map/theme';
import { parseForecast } from '@/lib/map/validate';
import { type BestTime, bestTime, bestTimeTitle, hourTicks, SLOT_GAP_PX, SLOT_MAX_PX, spokenStrip } from './bestTime';
import LoadState from './LoadState';
import Section from './Section';
import { useMinute } from './useMinute';
import { useSectionData } from './useSectionData';

/** The seat chance by half hour, as bars in the status colours, with the stretch to aim for underlined. */
function Strip({ slots, best }: Pick<BestTime, 'slots' | 'best'>) {
  const columns = { gridTemplateColumns: `repeat(${slots.length}, minmax(0, ${SLOT_MAX_PX}px))`, columnGap: SLOT_GAP_PX };
  return (
    <div className="strip" role="img" aria-label={spokenStrip(slots)} style={columns}>
      {slots.map((s, i) =>
        s.percent === null ? null : (
          <span key={s.start} className="strip__bar" style={{ gridColumn: i + 1, height: `${s.percent}%`, background: statusColor(s.label) }} />
        ),
      )}
      {best ? <span className="strip__best" style={{ gridColumn: `${best.from + 1} / ${best.to + 1}` }} /> : null}
      {hourTicks(slots).map(t => (
        <span key={t.index} className="strip__tick" style={{ gridColumn: t.index + 1 }}>
          {t.text}
        </span>
      ))}
    </div>
  );
}

function Forecast({ spotId, at, now, open }: { spotId: string; at: string | null; now: Date; open: boolean }) {
  const url = `/api/spots/${encodeURIComponent(spotId)}${at ? `?at=${encodeURIComponent(at)}` : ''}`;
  const res = useSectionData(url, parseForecast, open);
  if (res.status !== 'ready') return <LoadState res={res} what="the forecast" />;
  const { slots, best, summary } = bestTime(res.data, at === null ? now : null);
  return (
    <>
      <p className="besttime">{summary}</p>
      {slots.length > 0 ? <Strip slots={slots} best={best} /> : null}
    </>
  );
}

/** When to go: the rest of the day for the floor the headline figure comes from, so the two agree. */
export default function BestTimeSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const now = new Date(useMinute());
  const { id } = headlineSpot(summary).spot;
  return <Section title={bestTimeTitle(at, now)}>{open => <Forecast spotId={id} at={at} now={now} open={open} />}</Section>;
}
