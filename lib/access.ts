// Some places are kept for the students of one program, or for graduate students. Who someone is, as far as that goes. Pure.
import { PROGRAMS } from '@/data/programs';
import type { Access, ProgramId, Spot } from '@/lib/types';

/** What someone said of themselves. */
export interface Me {
  programs: ReadonlySet<ProgramId>;
  graduate: boolean;
}

/** Someone who said nothing. Only what is for everyone is for them. */
export const ANYONE: Me = { programs: new Set(), graduate: false };

export const isAnyone = (me: Me): boolean => me.programs.size === 0 && !me.graduate;

/** Whether a place is for this person: for everyone, or for people like them. */
export function isFor({ onlyFor, access }: Pick<Spot, 'onlyFor' | 'access'>, me: Me = ANYONE): boolean {
  if (onlyFor === undefined) return true;
  if (!access) return false;
  const { programs, level } = access;
  return (!programs || programs.some(p => me.programs.has(p))) && (!level || (level === 'graduate') === me.graduate);
}

/** Whether it is certain that this person can use a place, which is what sending them there takes. */
export const surelyFor = (spot: Pick<Spot, 'onlyFor' | 'access'>, me?: Me): boolean => isFor(spot, me) && !spot.access?.some;

/** Who a place is kept for. */
export interface KeptFor {
  /** As the end of "only for ...". */
  who: string;
  /** Left out when it doesn't go by what people study, or when there are several places for different people. */
  access?: Access;
}

/** Who places that aren't for everyone are kept for, together. */
export function keptFor(spots: readonly Pick<Spot, 'onlyFor' | 'access'>[]): KeptFor {
  const who = [...new Set(spots.flatMap(s => s.onlyFor ?? []))];
  const access = who.length === 1 ? spots.find(s => s.onlyFor)?.access : undefined;
  return { who: who.join(' or '), ...(access ? { access } : {}) };
}

/** The same person, having said that a place is for them. */
export function oneOf({ programs, level }: Access, me: Me): Me {
  return { programs: new Set([...me.programs, ...(programs?.slice(0, 1) ?? [])]), graduate: level ? level === 'graduate' : me.graduate };
}

// ---- As text ----
// "computer-science,graduate": in an address, and in the cookie that keeps it (lib/useMe).

export const ME_COOKIE = 'study';

const GRADUATE = 'graduate';

/** The words that can be in it. */
export const ME_WORDS: readonly string[] = [...PROGRAMS.map(p => p.id), GRADUATE];

export const meText = (me: Me): string => ME_WORDS.filter(w => (w === GRADUATE ? me.graduate : me.programs.has(w as ProgramId))).join(',');

/** Words that mean nothing here are left out. */
export function readMe(text: string | null | undefined): Me {
  const words = new Set((text ?? '').split(','));
  const programs = PROGRAMS.flatMap(p => (words.has(p.id) ? [p.id] : []));
  return programs.length || words.has(GRADUATE) ? { programs: new Set(programs), graduate: words.has(GRADUATE) } : ANYONE;
}

/** What to call them: "Computer Science", "Law, graduate", "3 programs". Null when they said nothing. */
export function meName(me: Me): string | null {
  const names = PROGRAMS.filter(p => me.programs.has(p.id)).map(p => p.name);
  if (names.length === 0) return me.graduate ? 'Graduate student' : null;
  return `${names.length === 1 ? names[0] : `${names.length} programs`}${me.graduate ? ', graduate' : ''}`;
}
