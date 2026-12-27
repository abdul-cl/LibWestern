import { displayName, nameWithin } from '@/lib/names';
import { NOISE_TEXT } from '@/lib/recommend';
import type { Amenity, Building, Spot, Vibe } from '@/lib/types';

const AMENITY: Record<Amenity, string> = {
  outlets: 'outlets',
  'food-allowed': 'food allowed',
  whiteboards: 'whiteboards',
  computers: 'computers',
  printing: 'printing',
  'natural-light': 'natural light',
};

const VIBE: Record<Vibe, string> = {
  sunny: AMENITY['natural-light'],
  cozy: 'cozy',
  'late-night': 'open late',
  'group-friendly': 'good for groups',
  'food-nearby': 'food nearby',
};

/** One entry of Good to know: a spot, or several with the same facts and tip. */
export interface SpotEntry {
  ids: string[];
  /** Null when the spot is the whole place, so its name is already the title. */
  name: string | null;
  facts: string;
  tip?: string;
  /** Where its rooms are booked. */
  bookAt?: string;
}

const sentence = (words: string): string => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;

function whichFloor({ name, floor }: Spot): string {
  const f = floor.toLowerCase();
  if (name.toLowerCase().includes(f)) return '';
  if (f === 'basement') return ' in the basement';
  if (f.startsWith('level ')) return ` on ${f}`;
  return / level$|^mezzanine$|stacks/.test(f) ? ` ${f.endsWith('stacks') ? 'in' : 'on'} the ${f}` : ` on the ${f} floor`;
}

function factsOf(spot: Spot): string {
  const seats = `${spot.seatsSource === 'official' ? '' : 'about '}${spot.seats} seats${whichFloor(spot)}`;
  const has = new Set([...spot.amenities.map(a => AMENITY[a]), ...(spot.vibe ?? []).map(v => VIBE[v])]);
  if (spot.gem) has.add('lesser known');
  return [spot.onlyFor ? `only for ${spot.onlyFor}` : '', `${NOISE_TEXT[spot.noise]}, ${seats}`, [...has].join(', ')].filter(Boolean).map(sentence).join(' ');
}

/** "Main Floor and Mezzanine"; names that differ only in their number share the rest: "Stacks 1, 5 and 6". */
export function joinNames(names: readonly string[]): string {
  const numbered = names.map(n => /^(.*\D)(\d+)$/.exec(n));
  const shared = numbered[0]?.[1];
  const alike = shared !== undefined && numbered.every(m => m?.[1] === shared);
  const parts = names.map((n, i) => (alike && i > 0 ? n.slice(shared.length) : n));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts.join('');
}

/** What to tell a student about a place's spots, in the order given, saying the same thing only once. */
export function goodToKnow(spots: readonly Spot[], building: Pick<Building, 'name' | 'shortName'>): SpotEntry[] {
  const groups = new Map<string, { spots: Spot[]; facts: string }>();
  for (const spot of spots) {
    const facts = factsOf(spot);
    const key = `${facts}\n${spot.tip ?? ''}`;
    const group = groups.get(key);
    if (group) group.spots.push(spot);
    else groups.set(key, { spots: [spot], facts });
  }
  return [...groups.values()].map(({ spots: same, facts }) => {
    const name = joinNames(same.map(s => nameWithin(s.name, building)));
    const { tip, bookAt } = same[0];
    const repeats = name === displayName(building) || building.name.toLowerCase().includes(name.toLowerCase());
    return { ids: same.map(s => s.id), name: repeats ? null : name, facts, ...(tip ? { tip } : {}), ...(bookAt ? { bookAt } : {}) };
  });
}
