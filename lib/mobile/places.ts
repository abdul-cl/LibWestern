import type { BuildingSummary } from '@/lib/map/buildings';
import { viewedAt } from '@/lib/map/time';

function byName(a: BuildingSummary, b: BuildingSummary): number {
  return a.name.localeCompare(b.name, 'en');
}

/** 0 for places with a seat chance, 1 for unknown ones, 2 for closed ones. */
function tier(s: BuildingSummary): number {
  if (typeof s.best.percent === 'number') return 0;
  return s.best.label === 'Closed' ? 2 : 1;
}

/** Best seat chance first (equal chances by name), then places with no estimate, then closed ones. */
export function rankPlaces(summaries: Iterable<BuildingSummary>): BuildingSummary[] {
  return [...summaries].sort((a, b) => {
    const ta = tier(a);
    const tb = tier(b);
    if (ta !== tb) return ta - tb;
    if (ta === 0) {
      const d = (b.best.percent as number) - (a.best.percent as number);
      if (d !== 0) return d;
    }
    return byName(a, b);
  });
}

/** Lowercase, no diacritics, "&" as "and", no other punctuation, single spaces. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every query word is the start of some word in the building's name or one of its spots' names. */
export function matchesQuery(summary: BuildingSummary, query: string): boolean {
  const words = normalizeText(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeText([summary.name, ...summary.views.map(v => v.spot.name)].join(' ')).split(' ');
  return words.every(w => haystack.some(h => h.startsWith(w)));
}

const whenFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Toronto',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** "Seat chances right now", or "Seat chances for Fri, Dec 18, 3:00 PM" (Toronto time) for a picked `at`. */
export function listSubtitle(at: string | null, now: Date = new Date()): string {
  if (at === null) return 'Seat chances right now';
  return `Seat chances for ${whenFormat.format(viewedAt(at, now)).replace(/[\u202f\u00a0]/g, ' ')}`;
}
