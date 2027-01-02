// Pure shared type declarations. Must import nothing.

export type DayType = 'weekday' | 'friday' | 'saturday' | 'sunday';

export type Phase =
  | 'term-start'
  | 'regular'
  | 'midterms'
  | 'reading-week'
  | 'exam-eve'
  | 'final-exams'
  | 'exams-end'
  | 'holiday-closure'
  | 'summer';

/** Inclusive ISO date range (YYYY-MM-DD) in which a phase applies. */
export interface PhaseRange {
  phase: Phase;
  start: string;
  end: string;
}

/** A span of open time on one day. "HH:MM" 24h. `to <= from` means it ends the next day; "00:00" to "24:00" is all day. */
export interface Interval {
  from: string;
  to: string;
}

/** Intervals when open, null when closed, 'unknown' when hours could not be determined. */
export type DayHours = Interval[] | null | 'unknown';

/** Where a building's hours come from. */
export type HoursRef = { source: 'libcal'; lid: number } | { source: 'static'; scheduleId: string };

// ---- Catalogue (data/buildings.ts, data/spots.ts, data/rooms.generated.ts) ----

export type SpotKind = 'library-floor' | 'bookable-room' | 'informal';
export type Noise = 'silent' | 'quiet' | 'social';
export type Confidence = 'low' | 'medium' | 'high';

export type ProfileId =
  | 'big-library'
  | 'small-library'
  | 'student-centre'
  | 'faculty-lounge'
  | 'sports-centre'
  | 'lecture-hall';

export type Amenity = 'outlets' | 'food-allowed' | 'whiteboards' | 'computers' | 'printing' | 'natural-light';
export type Vibe = 'sunny' | 'cozy' | 'late-night' | 'group-friendly' | 'food-nearby';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Building {
  id: string;
  name: string;
  /** What Western or its students call it, at most 18 characters. Absent when there is no name they really use. */
  shortName?: string;
  coords: LatLng;
  hours: HoursRef;
  isLibrary: boolean;
  /** LibCal "spaces" location id (room booking grid), for libraries with bookable rooms. */
  spacesLid?: number;
}

/** A bookable room as listed on https://calendar.lib.uwo.ca/allspaces. */
export interface LibcalRoom {
  eid: number;
  lid: number;
  name: string;
  capacity: number;
  grouping: string;
}

/** What students can say they study, where some places are kept for it (data/programs.ts). */
export type ProgramId = 'anthropology' | 'business' | 'computer-science' | 'engineering' | 'fims' | 'health-studies' | 'law' | 'science' | 'social-science';

/** Who may use a place that isn't for everyone, by what they study and how far along they are: both, where both are given. */
export interface Access {
  /** Students of any of these. The first is the one the place is named for. */
  programs?: ProgramId[];
  level?: 'undergraduate' | 'graduate';
  /** Only some of them may, such as upper years. What they said of themselves doesn't tell, so nobody is sent there. */
  some?: true;
}

export interface Spot {
  id: string;
  name: string;
  buildingId: string;
  floor: string;
  level?: number;
  kind: SpotKind;
  seats: number;
  seatsSource: 'official' | 'estimated';
  noise: Noise;
  amenities: Amenity[];
  profile: ProfileId;
  /** How much sooner (above 0) or later it fills than most places of its kind, in log-odds: at 1, one that is usually half full is 73% full instead. */
  pull?: number;
  /** The share of its seats (0-1) that are at tables and in booths, which half of us won't share with a stranger. Counted on its floor plan. */
  atTables?: number;
  libcal?: { lid: number; eid: number };
  /** The only people who may use it, as the end of "only for ...". */
  onlyFor?: string;
  /** Which people those are, when it goes by what they study. Without it, nobody is taken to be one of them. */
  access?: Access;
  /** Rooms that have to be booked, on this page. Whether one is free isn't known here, so they get no seat chance. */
  bookAt?: string;
  /** When it can be used, if that isn't whenever its building is open. */
  hours?: HoursRef;
  /** Dates are inclusive. Without them, for good or until further notice. */
  closed?: { from?: string; until?: string; reason: string };
  confidence: Confidence;
  tip?: string;
  /** Lesser-known spot. */
  gem?: boolean;
  vibe?: Vibe[];
  groupMax?: number;
  /** Defaults to the building's coords. */
  coords?: LatLng;
}

// ---- Estimates (lib/estimate/estimate.ts) ----

export type Label = 'Lots of space' | 'Some space' | 'Tight' | 'Very unlikely' | 'Closed' | 'Unknown';

export interface Estimate {
  status: 'open' | 'closed' | 'unknown-hours';
  /** Seat chance 0-100; null when closed or there is no data. */
  percent: number | null;
  label: Label;
  confidence: Confidence;
  why: string[];
  /** The share of its places (lib/floors/crowd.ts) that is taken, 0-1. Not for bookable rooms, nor when closed. */
  taken?: number;
  /** ISO instant. */
  opensAt?: string;
  /** ISO instant. */
  closesAt?: string;
}
