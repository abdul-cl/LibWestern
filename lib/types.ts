// Pure shared type declarations. Must import nothing.

export type DayType = 'weekday' | 'friday' | 'saturday' | 'sunday';

export type Phase =
  | 'term-start'
  | 'regular'
  | 'midterms'
  | 'reading-week'
  | 'exam-eve'
  | 'final-exams'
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
  | 'quiet-library'
  | 'small-library'
  | 'student-centre'
  | 'faculty-lounge'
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
  /** Multiplier on the profile's base occupancy: >1 busier than a typical floor of that profile. */
  floorWeight?: number;
  libcal?: { lid: number; eid: number };
  /** The only people who may use it, as the end of "only for ...". */
  onlyFor?: string;
  closed?: { until?: string; reason: string };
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

export type Label = 'Lots of space' | 'Filling up' | 'Tight' | 'Very unlikely' | 'Closed' | 'Unknown';

export interface Estimate {
  status: 'open' | 'closed' | 'unknown-hours';
  /** Seat chance 0-100; null when closed or there is no data. */
  percent: number | null;
  label: Label;
  confidence: Confidence;
  why: string[];
  /** How much of the place is taken, 0-1. Not for bookable rooms, nor when closed. */
  taken?: number;
  /** ISO instant. */
  opensAt?: string;
  /** ISO instant. */
  closesAt?: string;
}
