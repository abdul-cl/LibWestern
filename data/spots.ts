import type { LibcalRoom, Spot } from '@/lib/types';
import { LIBCAL_ROOMS } from '@/data/rooms.generated';

// Spot catalogue. Seat counts, noise zones and floors are from Western Libraries pages unless marked.
// Sources (fetched 2026-12-16):
//  [W-study]  Weldon study space page        https://lib.uwo.ca/weldon/studyspace.html
//  [T-study]  Taylor study space page        https://lib.uwo.ca/taylor/studyspace.html
//  [A11y]     Physical Spaces (accessibility) https://www.lib.uwo.ca/accessibility/physicalspaces.html
//  [LibCal]   each room's page               https://calendar.lib.uwo.ca/space/<eid>
//  [Ivey26]   Ivey HBA blog, March 2026      https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/
//  [Thrive25] Western Thrive "Hidden Campus Gems" https://uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html
//  [Ivey23]   Ivey HBA blog, Nov 2023        https://www.ivey.uwo.ca/hba/blog/2023/11/saving-weldon-western-s-lesser-known-study-spots
//  [Kings]    King's library, via web search summary of kings.uwo.ca library pages (ground floor collaborative, upper floor silent)
//  [Huron]    Huron library pages, https://huronu.ca/library/
//  [ERC]      https://www.lib.uwo.ca/education/studyspace.html
//  [Huron] outlets: https://huronu.ca/library/ (fetched 2026-12-22)
//  [Brescia]  see data/hours.ts 'brescia-commons'
//  [PAB]      https://cateringandconferences.uwo.ca/host-a-conference (atrium tables on the lower level) and
//             Western Gazette "Unconventional study spots on campus" (students work there between classes)
// "estimated" seat counts are our own guesses; the Libraries publish totals only (see below).

// ---- Library floors ----

const WELDON_FLOORS: Spot[] = [
  // Weldon total is ~1,100 seats (owner brief / 2021 Libraries notice). Official per-floor figures exist only for the
  // 3rd (~300 quiet spaces) and 4th (450+ silent spaces) [W-study]; the other four floors share the remaining ~350 (estimated).
  // No Weldon floor is closed (owner, 2026-12-16).
  // floorWeight: the ground/main floors are the entrance and social floors, so they fill first; the silent 4th fills last.
  { id: 'weldon-ground', name: 'Weldon Ground Floor', buildingId: 'weldon', floor: 'Ground', level: 0, kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers'], profile: 'big-library', floorWeight: 1.1, confidence: 'low', tip: 'Talking is fine along the main path. The Map and Data Centre has quiet study tables.', vibe: ['group-friendly'] },
  { id: 'weldon-main', name: 'Weldon Main Floor', buildingId: 'weldon', floor: 'Main', level: 1, kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers', 'printing'], profile: 'big-library', floorWeight: 1.1, confidence: 'low', tip: 'Entrance floor with couches, booths and long divided study tables. Talking is fine here.', vibe: ['group-friendly'] },
  { id: 'weldon-mezzanine', name: 'Weldon Mezzanine', buildingId: 'weldon', floor: 'Mezzanine', level: 1.5, kind: 'library-floor', seats: 50, seatsSource: 'estimated', noise: 'social', amenities: ['outlets'], profile: 'big-library', floorWeight: 1.0, confidence: 'low', tip: 'Banquette seating, next to the bookable group rooms.' },
  { id: 'weldon-2', name: 'Weldon 2nd Floor', buildingId: 'weldon', floor: '2nd', level: 2, kind: 'library-floor', seats: 80, seatsSource: 'estimated', noise: 'social', amenities: ['outlets'], profile: 'big-library', floorWeight: 1.0, confidence: 'low', tip: 'Conversation-friendly tables and long study tables.' },
  { id: 'weldon-3', name: 'Weldon 3rd Floor', buildingId: 'weldon', floor: '3rd', level: 3, kind: 'library-floor', seats: 300, seatsSource: 'official', noise: 'quiet', amenities: ['outlets'], profile: 'quiet-library', floorWeight: 0.95, confidence: 'medium', tip: 'Quiet zone, so keep your phone on vibrate and music in headphones. Talking is fine in the inner study room.' },
  { id: 'weldon-4', name: 'Weldon 4th Floor', buildingId: 'weldon', floor: '4th', level: 4, kind: 'library-floor', seats: 450, seatsSource: 'official', noise: 'silent', amenities: ['outlets'], profile: 'quiet-library', floorWeight: 0.9, confidence: 'medium', tip: 'Silent floor, no talking at all. Over 450 carrels and study tables.' },
];

// Taylor: "about 1,000 individual and group study spaces across all levels" [T-study] (the brief's 1,300 is the older
// 2021 figure). The per-floor split is our estimate and sums to ~1,000.
// floorWeight: the Main floor (entrance, cafe next door) is busiest; silent carrel floors and upper stacks fill later.
const TAYLOR_FLOORS: Spot[] = [
  { id: 'taylor-lower-ground', name: 'Taylor Lower Ground', buildingId: 'taylor', floor: 'Lower Ground', level: -1, kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets'], profile: 'quiet-library', floorWeight: 0.9, confidence: 'low', tip: 'Silent floor with carrels that have outlets and built-in lamps.' },
  { id: 'taylor-ground', name: 'Taylor Ground Floor', buildingId: 'taylor', floor: 'Ground', level: 0, kind: 'library-floor', seats: 220, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'whiteboards'], profile: 'big-library', floorWeight: 1.0, confidence: 'low', tip: 'Silent carrels on one side; the Collaborative Learning Centre is conversation-friendly.' },
  { id: 'taylor-main', name: 'Taylor Main Floor', buildingId: 'taylor', floor: 'Main', level: 1, kind: 'library-floor', seats: 190, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers', 'printing', 'food-allowed'], profile: 'big-library', floorWeight: 1.1, confidence: 'low', tip: 'Tables, comfy chairs and booths; Einstein\'s Cafe is right outside.', vibe: ['food-nearby', 'group-friendly'] },
  ...[1, 2, 3, 4, 5, 6].map<Spot>((n) => ({
    id: `taylor-${n}`,
    name: `Taylor Stacks ${n}`,
    buildingId: 'taylor',
    floor: `Stacks ${n}`,
    level: n + 1, // assumes Stacks N sits one level above Stacks N-1 over the Main floor
    kind: 'library-floor',
    seats: 80,
    seatsSource: 'estimated',
    noise: 'quiet',
    amenities: ['outlets', 'natural-light'],
    profile: 'quiet-library',
    floorWeight: 0.9,
    confidence: 'low',
    tip: n === 1 || n === 5 || n === 6 ? 'Quiet zone with tables by the windows and reading nooks.' : 'Quiet zone with larger tables between the shelves, often overlooked.',
    vibe: ['sunny'],
  })),
];

// Business (Bud Johnston Library, in the Ivey building): the Libraries' accessibility page says main + 2nd floor;
// LibCal calls the room level the mezzanine. We use "Mezzanine" to match LibCal. Seat counts are estimates.
// Law, Music and Education: one public floor each [A11y]. Seat counts estimated. Archives (lid 2994): the ARCC reading
// room is for consulting archival material, not general study seating, so it has no spot (see tests).
const SMALL_LIBRARIES: Spot[] = [
  { id: 'business-main', name: 'Business Library Main Floor', buildingId: 'business', floor: 'Main', level: 1, kind: 'library-floor', seats: 70, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'computers', 'natural-light'], profile: 'small-library', confidence: 'low', tip: 'Small, cozy and bright, and open to all Western students. Busier by day and calmer in the evening.', vibe: ['cozy', 'sunny'] }, // sources: Ivey26, Thrive25
  { id: 'business-mezzanine', name: 'Business Library Mezzanine', buildingId: 'business', floor: 'Mezzanine', level: 2, kind: 'library-floor', seats: 60, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'whiteboards'], profile: 'small-library', floorWeight: 0.95, confidence: 'low', tip: 'Extra study space plus the bookable group rooms.', vibe: ['cozy'] },
  { id: 'law-2', name: 'Law Library', buildingId: 'law', floor: '2nd', level: 2, kind: 'library-floor', seats: 120, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'small-library', confidence: 'low', gem: true, tip: 'Often nearly empty, low noise, spiral staircase to the stacks.', vibe: ['cozy'] }, // sources: Ivey23
  { id: 'music-2', name: 'Music Library', buildingId: 'music', floor: '2nd', level: 2, kind: 'library-floor', seats: 60, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'natural-light'], profile: 'small-library', confidence: 'low', tip: 'Calm room in Talbot College with big windows over the greenery.', vibe: ['sunny', 'cozy'] }, // sources: Thrive25
  { id: 'education-ground', name: 'Education Resource Centre', buildingId: 'education', floor: 'Ground', level: 0, kind: 'library-floor', seats: 12, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'computers'], profile: 'small-library', confidence: 'low', tip: 'Quiet space for about 12 people, with a computer station. There is more seating down the hall.' }, // sources: ERC
];

// ---- Bookable LibCal rooms (derived from LIBCAL_ROOMS; floors confirmed on each room's LibCal page, 2026-12-16) ----

const ROOM_FLOOR: Record<number, string> = {
  // Business: "Located on the mezzanine level of the C.B. Bud Johnston Library"
  9331: 'Mezzanine', 9332: 'Mezzanine',
  // Taylor: media rooms 171A-E and study rooms 154-160 are on the Main floor; collaborative tables A-E (CLC room 053) are on Ground.
  9348: 'Main', 9349: 'Main', 9350: 'Main', 9351: 'Main', 9352: 'Main',
  9341: 'Main', 9342: 'Main', 9343: 'Main', 9344: 'Main', 9345: 'Main', 9346: 'Main', 9347: 'Main',
  9353: 'Ground', 9354: 'Ground', 9355: 'Ground', 9356: 'Ground', 9357: 'Ground',
  // Weldon: 17A/B (Map and Data Centre) and Scholars Lab are Ground; M2-M6 and the Family Room (M9) are Mezzanine;
  // 240 and 245A/C/D/E are on the 2nd floor; 342 is on the 3rd; 441 on the 4th.
  9364: 'Ground', 9365: 'Ground', 35267: 'Ground', 35268: 'Ground',
  22796: 'Mezzanine', 22797: 'Mezzanine', 22798: 'Mezzanine', 22799: 'Mezzanine', 23237: 'Mezzanine', 23621: 'Mezzanine',
  9358: '2nd', 9360: '2nd', 9361: '2nd', 9362: '2nd', 9363: '2nd',
  34298: '3rd', 34299: '4th',
};

// Rooms that not everyone may book, as their LibCal pages say (checked 2026-12-26).
const ROOM_ONLY_FOR: Record<number, string> = {
  // "This room is only bookable by graduate students registered to access the Graduate Student Commons."
  35267: 'Graduate Student Commons members',
  35268: 'Graduate Student Commons members',
  // "This room is only available to current Western students, faculty, and researchers with children."
  23621: 'people with children',
};

const ROOM_BUILDING: Record<number, { id: string; short: string; profile: Spot['profile'] }> = {
  1347: { id: 'business', short: 'Business Library', profile: 'small-library' },
  1348: { id: 'taylor', short: 'Taylor', profile: 'big-library' },
  1349: { id: 'weldon', short: 'Weldon', profile: 'big-library' },
};

const LEVELS: Record<string, number> = { 'Lower Ground': -1, Ground: 0, Main: 1, Mezzanine: 1.5, '2nd': 2, '3rd': 3, '4th': 4 };

function roomSpot(r: LibcalRoom): Spot {
  const b = ROOM_BUILDING[r.lid];
  const floor = ROOM_FLOOR[r.eid];
  if (!b) throw new Error(`No building mapped for LibCal lid ${r.lid} (room ${r.eid} ${r.name})`);
  if (!floor) throw new Error(`No floor known for LibCal room ${r.eid} ${r.name}; add it to ROOM_FLOOR`);
  return {
    id: `room-${r.eid}`,
    name: `${b.short} ${r.name}`,
    buildingId: b.id,
    floor,
    level: LEVELS[floor],
    kind: 'bookable-room',
    seats: r.capacity,
    seatsSource: 'official',
    noise: 'social', // enclosed group rooms: talking is expected
    amenities: ['outlets'], // every room's LibCal page lists power (checked 2026-12-22)
    profile: b.profile,
    libcal: { lid: r.lid, eid: r.eid },
    onlyFor: ROOM_ONLY_FOR[r.eid],
    confidence: 'high',
    groupMax: r.capacity,
  };
}

const ROOMS: Spot[] = LIBCAL_ROOMS.map(roomSpot);

// ---- Affiliate colleges (estimated; no live data) ----

const AFFILIATES: Spot[] = [
  { id: 'huron-library', name: 'Huron Library', buildingId: 'huron', floor: 'Main', kind: 'library-floor', seats: 100, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'small-library', confidence: 'low', gem: true, tip: 'Hard to find, with a cozy old-world feel. The Reading Room tables and upper stacks have outlets.', vibe: ['cozy'], groupMax: 6 }, // sources: Thrive25, Huron
  { id: 'kings-ground', name: "King's Main Floor", buildingId: 'kings', floor: 'Main', kind: 'library-floor', seats: 90, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed'], profile: 'small-library', confidence: 'low', gem: true, tip: 'Collaborative floor with group rooms. Lidded drinks and snacks are fine, and there is a small cafe nearby.', vibe: ['group-friendly', 'food-nearby'], groupMax: 8 }, // sources: Kings, Thrive25
  { id: 'kings-upstairs', name: "King's Upstairs Silent Study", buildingId: 'kings', floor: '2nd', level: 2, kind: 'library-floor', seats: 80, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets', 'natural-light'], profile: 'small-library', confidence: 'low', gem: true, tip: 'Silent study reading rooms upstairs. A good fallback when main campus is full.', vibe: ['cozy'] }, // sources: Kings, Thrive25
  { id: 'brescia-library', name: 'Brescia Common Spaces', buildingId: 'brescia', floor: 'Main', kind: 'informal', seats: 80, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'faculty-lounge', confidence: 'low', tip: 'The old Beryl Ivey Library is now Western International College. Western students can use its common spaces on weekdays.' }, // sources: Brescia
];

// ---- Informal spots. confidence 'low' (estimated seats) unless noted. ----

const INFORMAL: Spot[] = [
  { id: 'ucc-atrium', name: 'UCC Atrium and Concourse', buildingId: 'ucc', floor: 'Main', level: 1, kind: 'informal', seats: 200, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'outlets'], profile: 'student-centre', confidence: 'low', tip: 'Loud and central, with the food court and the Spoke right here.', vibe: ['food-nearby', 'group-friendly'], groupMax: 8 },
  { id: 'ucc-3rd', name: 'UCC 3rd Floor', buildingId: 'ucc', floor: '3rd', level: 3, kind: 'informal', seats: 120, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'food-allowed'], profile: 'student-centre', confidence: 'low', gem: true, tip: 'Quiet seating on the third floor of the student centre, with outlets and food allowed.' }, // sources: Ivey26 describes it as open 24/7, but the USC lists building hours of 6am-8pm weekdays, so the building hours apply (no 24/7 claim in the tip, no late-night vibe)
  { id: 'ucc-mustang-lounge', name: 'Mustang Lounge', buildingId: 'ucc', floor: '2nd', level: 2, kind: 'informal', seats: 80, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'food-allowed'], profile: 'student-centre', confidence: 'low', gem: true, tip: 'Head to the top level. It is usually quieter and often has open seats.', vibe: ['cozy', 'food-nearby'] }, // sources: Thrive25
  { id: 'ssc-basement', name: 'Social Science Basement', buildingId: 'ssc', floor: 'Basement', level: -1, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'food-allowed'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Dim, brick-walled and roomy enough to pace; vending machines nearby.', groupMax: 4 }, // sources: Ivey26
  { id: 'somerville-house', name: 'Somerville House Lounge', buildingId: 'somerville', floor: 'Main', level: 1, kind: 'informal', seats: 90, seatsSource: 'estimated', noise: 'social', amenities: [], profile: 'faculty-lounge', confidence: 'low', tip: 'A social lounge where it is easy to get distracted. Better for company than deep focus.', vibe: ['group-friendly'] }, // sources: Ivey26
  // No published source. Access outside business hours may be limited.
  { id: 'wirb-atrium', name: 'WIRB Atrium', buildingId: 'wirb', floor: 'Main', level: 1, kind: 'informal', seats: 60, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Atrium seating in the research building on the north side of campus.', vibe: ['sunny'] },
  { id: 'pab-lounge', name: 'Physics Atrium', buildingId: 'pab', floor: 'Lower level', level: 0, kind: 'informal', seats: 40, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Tables and chairs in the Physics and Astronomy atrium. Usually quiet between classes.', groupMax: 5 }, // sources: PAB
  // No published source for the Spencer or Rec Centre seating, so neither claims outlets or whiteboards.
  { id: 'spencer-lounge', name: 'Spencer Eng Lounge', buildingId: 'spencer', floor: 'Main', level: 1, kind: 'informal', seats: 70, seatsSource: 'estimated', noise: 'social', amenities: [], profile: 'faculty-lounge', confidence: 'low', tip: 'Informal seating where engineering students hang out.', vibe: ['group-friendly'], groupMax: 6 },
  { id: 'thompson-atrium', name: 'Thompson Eng Atrium', buildingId: 'thompson', floor: 'Main', level: 1, kind: 'informal', seats: 100, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed', 'natural-light'], profile: 'faculty-lounge', confidence: 'low', tip: 'Busy with engineering students but bright, with a food court nearby.', vibe: ['sunny', 'food-nearby'] }, // sources: Ivey23
  { id: 'ivey-atrium', name: 'Ivey Atrium', buildingId: 'ivey', floor: 'Main', level: 1, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed'], profile: 'faculty-lounge', confidence: 'low', tip: 'Open seating inside the Ivey Building, right by the Business Library.', vibe: ['group-friendly'], groupMax: 8 },
  { id: 'sei-atrium', name: 'SEI Grand Hall', buildingId: 'sei', floor: 'Main', level: 1, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light', 'food-allowed'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Floor-to-ceiling windows, bright mornings, sunset views to the west. Popular seats fill by mid-morning.', vibe: ['sunny', 'food-nearby'] }, // sources: Ivey26, Thrive25
  { id: 'rec-centre-lounge', name: 'Rec Centre Lounge', buildingId: 'rec-centre', floor: 'Main', level: 1, kind: 'informal', seats: 60, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed'], profile: 'student-centre', confidence: 'low', tip: 'Casual seating in the Western Student Recreation Centre.', vibe: ['group-friendly'] },
  { id: 'fims-nursing-stairs', name: 'FIMS & Nursing Staircase Nook', buildingId: 'fims-nursing', floor: '2nd', level: 2, kind: 'informal', seats: 20, seatsSource: 'estimated', noise: 'silent', amenities: ['natural-light'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Climb the grand staircases to a secluded corner by the graduate space, with a railing over the atrium.', vibe: ['cozy', 'sunny'], groupMax: 2 }, // sources: Ivey23
  // Lecture halls: large rooms students use to study when no class is scheduled. We have no published schedule data, so
  // availability is a guess: all are low confidence, estimated seats, default-academic hours (approximate).
  // Which halls to list is our own pick of well-known big halls in these buildings (not verified against a source).
  { id: 'nsc-lecture-halls', name: 'Natural Sciences Lecture Halls', buildingId: 'nsc', floor: 'Main', level: 1, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first. Taylor Library is attached to this building.' },
  { id: 'middlesex-lecture-halls', name: 'Middlesex Lecture Halls', buildingId: 'middlesex', floor: 'Main', level: 1, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },
  { id: 'ssc-lecture-halls', name: 'Social Science Lecture Halls', buildingId: 'ssc', floor: '2nd', level: 2, kind: 'informal', seats: 150, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },
  { id: 'pab-lecture-halls', name: 'Physics Lecture Halls', buildingId: 'pab', floor: 'Main', level: 1, kind: 'informal', seats: 120, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },
];

export const SPOTS: readonly Spot[] = [
  ...WELDON_FLOORS,
  ...TAYLOR_FLOORS,
  ...SMALL_LIBRARIES,
  ...ROOMS,
  ...AFFILIATES,
  ...INFORMAL,
];
