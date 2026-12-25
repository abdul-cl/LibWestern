import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine } from '@/lib/map/panel';
import { viewedAt } from '@/lib/map/time';
import { displayName } from '@/lib/names';
import { formatTime } from '@/lib/recommend';
import type { Label } from '@/lib/types';

function byName(a: BuildingSummary, b: BuildingSummary): number {
  return displayName(a).localeCompare(displayName(b), 'en');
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

/** What students type for a building that neither its names nor its spots' names contain. */
const ALIASES: Record<string, string> = {
  archives: 'arcc',
  business: 'ivey bud',
  education: 'althouse teachers college',
  'fims-nursing': 'fnb',
  music: 'talbot',
  nsc: 'nat sci',
  pab: 'physics astronomy',
  'rec-centre': 'gym wsrc',
  sei: 'schmeichel entrepreneurship',
  spencer: 'seb eng',
  ssc: 'social science',
  taylor: 'sciences',
  thompson: 'teb eng',
  ucc: 'student centre community center',
  weldon: 'dbw',
};

/** Every query word is the start of some word in one of the building's names, its spots' names or its aliases. */
export function matchesQuery(summary: BuildingSummary, query: string): boolean {
  return matchesWords(searchWords(summary), query);
}

function searchWords(s: BuildingSummary): string[] {
  const names = [s.name, s.shortName ?? '', ALIASES[s.buildingId] ?? '', ...s.views.map(v => v.spot.name)];
  return normalizeText(names.join(' ')).split(' ');
}

export function matchesWords(haystack: readonly string[], query: string): boolean {
  return normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .every(w => haystack.some(h => h.startsWith(w)));
}

export interface PlaceFacts {
  hours: string;
  label: Label;
  percent: number | null;
}

/** A place's hours, status and chance, all read from its best estimate so they never disagree. */
export function placeFacts(summary: BuildingSummary, at: string | null, now: Date = new Date()): PlaceFacts {
  const { best } = summary;
  return {
    hours: hoursLine(best, viewedAt(at, now)),
    label: best.label,
    percent: best.percent === null ? null : Math.round(best.percent),
  };
}

export interface PlaceRow extends PlaceFacts {
  id: string;
  name: string;
  /** The row as a screen reader says it, in the order it is seen. */
  spoken: string;
  words: string[];
}

function chanceText({ label, percent }: PlaceFacts): string | null {
  if (percent !== null) return `${percent}% ${label}`;
  if (label === 'Unknown') return 'no seat estimate';
  return label === 'Closed' ? null : label; // the hours say it is closed
}

/** The ranked rows of the list. */
export function placeRows(summaries: Iterable<BuildingSummary>, at: string | null, now: Date = new Date()): PlaceRow[] {
  return rankPlaces(summaries).map(s => {
    const facts = placeFacts(s, at, now);
    const name = displayName(s);
    const spoken = [name, facts.hours, chanceText(facts)].filter(Boolean).join(', ');
    return { ...facts, id: s.buildingId, name, spoken, words: searchWords(s) };
  });
}

const whenFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Toronto',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/**
 * "Seat chances right now", or "Seat chances for Fri, Dec 18 at 3 PM" (Toronto time) for a picked `at`. With everything
 * closed there are none, so "Nothing looks open right now".
 */
export function listSubtitle(at: string | null, closed = false, now: Date = new Date()): string {
  if (at === null) return closed ? 'Nothing looks open right now' : 'Seat chances right now';
  const when = viewedAt(at, now);
  return `${closed ? 'Nothing looks open on' : 'Seat chances for'} ${whenFormat.format(when)} at ${formatTime(when.toISOString())}`;
}
