'use client';

import type { BuildingSummary } from '@/lib/map/buildings';
import { bestPoint, formatTime, mainSpot, sparklinePath } from '@/lib/map/panel';
import { THEME } from '@/lib/map/theme';
import { bestTimeTitle } from '@/lib/map/time';
import { useLazy } from '@/lib/map/useLazy';
import Section from './Section';

interface ForecastPoint {
  at: string;
  percent: number | null;
  label: string;
}

function parseForecast(body: unknown): ForecastPoint[] | null {
  const f = (body as { forecast?: unknown } | null)?.forecast;
  return Array.isArray(f) ? (f as ForecastPoint[]) : null;
}

const W = 300;
const H = 56;
const PAD = 5;

function Chart({ points }: { points: ForecastPoint[] }) {
  if (points.length === 0) return <p className="pnote">No forecast</p>;
  const best = bestPoint(points);
  if (!best) return <p className="pnote">No forecast</p>;
  const bx = points.length > 1 ? (best.index / (points.length - 1)) * W : 0;
  const by = H - (best.percent / 100) * H;
  return (
    <>
      <svg className="spark" viewBox={`${-PAD} ${-PAD} ${W + PAD * 2} ${H + PAD * 2}`} role="img" aria-label="Seat chance across the day">
        <path d={sparklinePath(points, W, H)} fill="none" stroke={THEME.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={bx} cy={by} r="4" fill={THEME.accent} stroke={THEME.panel} strokeWidth="2" />
      </svg>
      <p className="pnote">
        Best around <strong>{formatTime(points[best.index].at)}</strong> (est. {best.percent}%)
      </p>
    </>
  );
}

function Forecast({ spotId, at }: { spotId: string; at: string | null }) {
  const url = `/api/spots/${encodeURIComponent(spotId)}${at ? `?at=${encodeURIComponent(at)}` : ''}`;
  const res = useLazy(url, parseForecast);
  if (res.status === 'loading' || res.status === 'idle') return <p className="pnote">Loading forecast…</p>;
  if (res.status === 'error') {
    return (
      <p className="pnote pnote--error">
        Couldn&apos;t load the forecast ({res.message}).{' '}
        <button type="button" className="plink" onClick={res.retry}>
          Retry
        </button>
      </p>
    );
  }
  return <Chart points={res.data} />;
}

export default function BestTimeSection({ summary, at }: { summary: BuildingSummary; at: string | null }) {
  const spot = mainSpot(summary);
  return <Section title={bestTimeTitle(at)}>{open => (open ? <Forecast spotId={spot.spot.id} at={at} /> : null)}</Section>;
}
