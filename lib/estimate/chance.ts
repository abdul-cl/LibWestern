// From how full a place is to the chance that somebody who comes alone finds a seat there. Pure.
//
// The question isn't whether some seat is free. On a large floor one nearly always is: under a bag, or across from strangers. It is
// whether you find one without hunting for it, which is while less than 90% of the places are taken. About there libraries begin to
// say that it gets difficult [Edinburgh]. And what we go by is only how full a place usually is at such a time. The same hour differs
// by 15 points or more from one day to the next, so a place that is usually 86% full has a seat for you about every other time.
//
// Half of us won't sit down at a table where a stranger already is [Bilkent]. For them only a table to themselves will do, and the
// last of those goes when a little over half of the places are taken, as most tables are held by one or two people.
//
//  [Karlsruhe]  39,047 head counts by the staff of the university's libraries, on 1,128 days from 2013 to 2026. Averaged over hours
//               and rooms that are equally full, there was this much room, give or take 8 points. A single room can be off by more.
//               https://seatfinder.bibliothek.kit.edu/karlsruhe/
//  [Tübingen]   2.7 million readings in 16 reading rooms, 2016 to 2024: the same, give or take 5  https://github.com/ShalinGhe/Seat-Advisor
//  [Mannheim]   four libraries of 300 to 700 seats, 2024 to 2025: there was room up to 16 points more often than this says
//               https://github.com/robert-kratz/uni-mannheim-bib-scraper
//  [Edinburgh]  the words its Main Library puts to how full it is: a choice of seats up to 70%, difficult from 85%, packed from 95%
//               https://github.com/UoEMainLibrary/OccupancyApp
//  [Bilkent]    İmamoğlu and Gürel, 2016: 51% would not join one person at a table for four, 22% with dividers on it
//               https://doi.org/10.1016/j.acalib.2015.10.009
// The curve is a little less steep than those counts make it, because they know how full the place usually is and we guess.

/** Log-odds. What is added in them counts alike for a quiet place and a busy one, and never leads past empty or full. */
export const logit = (p: number): number => Math.log(p / (1 - p));
export const logistic = (x: number): number => 1 / (1 + Math.exp(-x));

/** In log-odds of the share taken, where there is a seat every other time: any seat (86%), and a table to yourself (57%). */
const ANY_SEAT = 1.85;
const OWN_TABLE = 0.29;
/** How fast the chance falls from there. */
const STEEPNESS = 1.45;
/** How many won't share a table with strangers. */
const APART = 0.5;
/** Nothing is known to be emptier or fuller than this. */
const [EMPTIEST, FULLEST] = [0.01, 0.99];

/**
 * The chance (0-1) of finding a seat where this share (0-1) of the places is usually taken, and this share of the seats is at tables
 * and in booths.
 */
export function chanceAt(taken: number, atTables = 0): number {
  const full = logit(Math.min(FULLEST, Math.max(EMPTIEST, taken)));
  const any = logistic(STEEPNESS * (ANY_SEAT - full));
  const own = logistic(STEEPNESS * (OWN_TABLE - full));
  return any - APART * atTables * (any - own);
}

/** To the nearest 5%, which is as fine as any of this is. */
export const toFives = (share: number): number => Math.round(share * 20) * 5;

/** A chance (0-1) as it is shown, in percent. A guess is never certain, either way. */
export const shownChance = (chance: number): number => Math.min(95, Math.max(5, toFives(chance)));
