import { BUILDINGS } from '@/data/buildings';
import { type BuildingSummary, placeLabel } from '@/lib/map/buildings';
import { statusColor } from '@/lib/map/theme';
import { displayName } from '@/lib/names';

/** What a building's label on the map says, and what ranks it when there is no room for them all (lib/map/declutter). */
export interface MarkerLabel {
  /** What people call the building. */
  name: string;
  /** "82%"; null when it is closed, there is no estimate, or it isn't for the person looking. */
  percent: string | null;
  /** Nothing in it is for the person looking. */
  locked: boolean;
  /** Its status colour. */
  color: string;
  /** Seat chance 0-100, or -1 without one. */
  chance: number;
  /** Seats in the whole building. */
  seats: number;
  /** The label read aloud, with the official name too, which the eye gets on hover. */
  spoken: string;
}

/** The most characters a label shows. Short names have at most 18; this is for an official name standing in for one. */
const NAME_MAX = 22;

/** A name that fits a label: one that is too long is cut after a whole word. */
export function labelName(name: string): string {
  if (name.length <= NAME_MAX) return name;
  const end = name.lastIndexOf(' ', NAME_MAX);
  return `${name.slice(0, end > 0 ? end : NAME_MAX)}…`;
}

/** What the building is officially called. */
export const fullName = (buildingId: string, summary?: BuildingSummary): string => (summary ?? BUILDINGS.find(b => b.id === buildingId))?.name ?? buildingId;

/** A building's label: live data when there is a summary, else just its catalogue name. */
export function markerLabel(buildingId: string, summary: BuildingSummary | undefined): MarkerLabel {
  const building = summary ?? BUILDINGS.find(b => b.id === buildingId);
  const name = building ? labelName(displayName(building)) : buildingId;
  const keptFor = summary?.keptFor;
  const chance = keptFor ? null : (summary?.best.percent ?? null);
  const percent = chance === null ? null : `${chance}%`;
  const status = summary ? placeLabel(summary) : 'Unknown';
  const facts = keptFor ? `only for ${keptFor.who}` : percent ? `${percent} seat chance` : status === 'Closed' ? 'closed' : 'no seat estimate';
  return {
    name,
    percent,
    locked: keptFor !== undefined,
    color: statusColor(status),
    chance: chance ?? -1,
    seats: summary?.views.reduce((sum, v) => sum + v.spot.seats, 0) ?? 0,
    spoken: [...new Set([name, building?.name ?? name]), facts].join(', '),
  };
}
