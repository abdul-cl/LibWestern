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
// Seat counts (fetched 2026-12-26):
//  [W-study], [T-study], [ERC] above, and the same page of the Business, Law and Music libraries
//             (https://www.lib.uwo.ca/business/studyspace.html, /law/, /music/)
//  [W-plan]   The architects' furniture plans of Weldon's Main floor and Mezzanine, counted seat by seat
//             https://www.archdaily.com/1009755/weldon-library-revitalization-perkins-and-will
//  [Space17]  The Libraries' space master plan, 2017: walls and study zones of most floors
//             https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf
//  [W-tour]   Weldon self-guided tour, August 2026  https://www.lib.uwo.ca/files/weldon/self-guided-tour.pdf
//  [Impact25] The Libraries' 2024-25 impact report (90 seats in the Silent Study Room)  https://www.lib.uwo.ca/aboutwl/
//  [USC]      Room plans with a scale  https://westernusc.ca/services/reservations/
//  [Venues]   Room capacities  https://cateringandconferences.uwo.ca/venues
//  [IPB]      Room capacities, May 2026  https://www.ipb.uwo.ca/reservations/rental-costs.pdf
//  [FNB]      Furnished plans and photos  https://www.arch2o.com/fims-and-nursing-building-architects-tillmann-ruth-robinson/
//  [Thrive21] https://www.uwo.ca/se/thrive/blog/2021/9_underrated_spots_on_campus_.html
//  [Thrive23] https://www.uwo.ca/se/thrive/blog/2023/my-top-5-study-spots-on-campus.html
// How full places get (read 2027-01-02). `pull` is how much sooner or later a place fills than most of its kind. Only Weldon's Main floor
// and Mezzanine were ever counted. The others go by what students and Western wrote, and places nobody wrote about have none.
//  [Weldon22] The Libraries' count of Weldon, April 2022
//             https://www.lib.uwo.ca/files/research/Weldon%20Renovated%20Space%20Assessment%20Report.pdf
//  [Thrive24] https://www.uwo.ca/se/thrive/blog/2024/my-top-5-study-spots-on-campus.html (Weldon's 4th floor, Taylor's stacks, King's)
//  [Thrive26] https://www.uwo.ca/se/thrive/blog/2026/from-lattes-to-late-nights-your-exam-season-cafe-crawl.html (UCC 2nd floor, SEI)
//  [SAC24]    Notes of the Libraries' student council, November 2024: the UCC is too full to eat in
//             https://www.lib.uwo.ca/files/aboutwl/sac/2024-11-26.pdf
//  [SSC16]    Western News, 2016: "there's not a seat to be had" in Social Science at prime time. Its Reading Room has opened since.
//             https://news.westernu.ca/2016/11/reading-room-help-relieve-student-space-pressure/
//  [SSSC23]   Social Science students, 2023: Physics and the Law Library are quite empty
//             https://www.ssscwestern.com/post/favourite-study-spots-on-campus-that-isn-t-weldon
//  [HC16]     https://www.hercampus.com/school/western/10-amazing-places-study-and-campus/ (IGAB, King's)
//  [Ivey23] Thompson's halls packed, Thames Hall and the Law Library quiet. [Ivey26] Ivey's hall is a contest, and SEI's best seats go by
//  mid-morning. [Thrive21] Music has a seat for you. [Thrive23] So has Physics. [Thrive25] Mustang Lounge's upper level often does.
// "official" seat counts are published for that floor or room. "estimated" ones are ours: counted on a plan, a share of a
// published total, or a guess, as the comments say. Only seats that any Western student can use are counted.

// ---- Library floors ----

const WELDON_FLOORS: Spot[] = [
  // The Libraries count over 900 conversation-friendly spaces on several floors, around 300 quiet ones on the 3rd and over
  // 450 silent ones on the 4th [W-study]. The 900 are split by the furniture plans of the Main floor (450) and Mezzanine (170)
  // [W-plan] and by floor area for the rest: Ground 110 and 2nd 170. The 300 take in the 3rd floor's inner study room, where
  // talking is fine: its window bays and corners have room for no more than about 130 seats [Space17].
  // The Main floor also has the Silent Study Room, 90 seats, open since December 2024 [Impact25].
  // No Weldon floor is closed (owner, 2026-12-16). The 5th is left out: it has been the staff floor since 2021, and neither
  // [W-study] nor [W-tour] offers seats there.
  // pull: [Weldon22] found the Mezzanine the fullest at every hour, and fuller than the Main floor by about that much. Students go up to the
  // 4th when the 3rd is full [Thrive24].
  { id: 'weldon-ground', name: 'Weldon Ground Floor', buildingId: 'weldon', floor: 'Ground', level: 0, kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers'], profile: 'big-library', atTables: 0.7, confidence: 'low', tip: 'Talking is fine along the main path. The Map and Data Centre has quiet study tables.', vibe: ['group-friendly'] },
  { id: 'weldon-main', name: 'Weldon Main Floor', buildingId: 'weldon', floor: 'Main', level: 1, kind: 'library-floor', seats: 540, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers', 'printing'], profile: 'big-library', pull: 0.1, atTables: 0.6, confidence: 'medium', tip: 'Entrance floor with booths, couches and long divided tables, where talking is fine. The Silent Study Room, behind the glass wall across from the wooden stairs, has 90 of the seats.', vibe: ['group-friendly'] },
  { id: 'weldon-mezzanine', name: 'Weldon Mezzanine', buildingId: 'weldon', floor: 'Mezzanine', level: 1.5, kind: 'library-floor', seats: 170, seatsSource: 'estimated', noise: 'social', amenities: ['outlets'], profile: 'big-library', pull: 0.35, atTables: 0.4, confidence: 'medium', tip: 'Window tables, couch booths and a counter over the Great Hall, next to the bookable group rooms. One of the most popular areas.' },
  { id: 'weldon-2', name: 'Weldon 2nd Floor', buildingId: 'weldon', floor: '2nd', level: 2, kind: 'library-floor', seats: 170, seatsSource: 'estimated', noise: 'social', amenities: ['outlets'], profile: 'big-library', atTables: 1, confidence: 'low', tip: 'Conversation-friendly tables for four, some of them along a wall with outlets.' },
  { id: 'weldon-3', name: 'Weldon 3rd Floor', buildingId: 'weldon', floor: '3rd', level: 3, kind: 'library-floor', seats: 300, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'big-library', pull: 0.1, atTables: 0.6, confidence: 'medium', tip: 'Quiet zone, so keep your phone on vibrate and music in headphones. Talking is fine in the inner study room.' },
  { id: 'weldon-4', name: 'Weldon 4th Floor', buildingId: 'weldon', floor: '4th', level: 4, kind: 'library-floor', seats: 450, seatsSource: 'official', noise: 'silent', amenities: ['outlets'], profile: 'big-library', pull: -0.1, atTables: 0.3, confidence: 'medium', tip: 'Silent floor, no talking at all. Over 450 seats at carrels and study tables.' },
];

// Taylor: "1,000 individual and group study spaces" on all levels [T-study] (the brief's 1,300 is the older 2021 figure).
// The split is ours, by the area each floor gives to seats on the plans [Space17]. The six stack levels are nearly all
// shelves: a row of tables along the outer wall is what the photos show, and that wall has windows on all but the lowest.
// pull: the Main floor (entrance, cafe next door) is the busiest [Thrive23]. Few people know the tables in the stacks [Ivey26], and there are
// so many levels of them that all being taken is unlikely [Thrive24].
// No food claim: the Libraries set food rules zone by zone (lib.uwo.ca/policies/foodpolicy.html), and [Thrive23] says Taylor
// has a no-food policy, with tables to eat at outside it.
const TAYLOR_FLOORS: Spot[] = [
  { id: 'taylor-lower-ground', name: 'Taylor Lower Ground', buildingId: 'taylor', floor: 'Lower Ground', level: -1, kind: 'library-floor', seats: 370, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets'], profile: 'big-library', pull: -0.15, atTables: 0.3, confidence: 'low', tip: 'Silent floor with carrels that have outlets and built-in lamps.' },
  { id: 'taylor-ground', name: 'Taylor Ground Floor', buildingId: 'taylor', floor: 'Ground', level: 0, kind: 'library-floor', seats: 320, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets', 'whiteboards'], profile: 'big-library', atTables: 0.5, confidence: 'low', tip: 'Silent carrels and tables. Only the Collaborative Learning Centre is conversation-friendly.' },
  { id: 'taylor-main', name: 'Taylor Main Floor', buildingId: 'taylor', floor: 'Main', level: 1, kind: 'library-floor', seats: 220, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers', 'printing'], profile: 'big-library', pull: 0.3, atTables: 0.85, confidence: 'low', tip: 'Tables, comfy chairs and booths; Einstein\'s Cafe is right outside.', vibe: ['food-nearby', 'group-friendly'] },
  ...[1, 2, 3, 4, 5, 6].map<Spot>((n) => ({
    id: `taylor-${n}`,
    name: `Taylor Stacks ${n}`,
    buildingId: 'taylor',
    floor: `Stacks ${n}`,
    // A tower of low levels beside the rest: 1 is just below the Ground floor, 3 is level with Main. Listed together above it.
    level: n + 1,
    kind: 'library-floor',
    seats: 15,
    seatsSource: 'estimated',
    noise: 'quiet',
    amenities: n === 1 ? ['outlets'] : ['outlets', 'natural-light'],
    profile: 'big-library',
    pull: -0.9,
    atTables: n === 1 || n > 4 ? 0.8 : 1,
    confidence: 'low',
    tip:
      n === 1 ? 'Just below the Ground floor. Quiet zone with group tables and a reading nook.' : n === 3 ? 'Level with the Main floor. Quiet zone with larger tables by the windows, often overlooked.' : n > 4 ? 'Quiet zone with tables by the windows and a reading nook.' : 'Quiet zone with larger tables by the windows, often overlooked.',
    vibe: n === 1 ? undefined : ['sunny'],
  })),
];

// Business (Bud Johnston Library, in the Ivey building): the Libraries' accessibility page says main + 2nd floor;
// LibCal calls the room level the mezzanine. We use "Mezzanine" to match LibCal. 180 seats are published for both floors,
// 16 of them in the rooms.
// Law, Music and Education: one public floor each [A11y]. Law's 270 published seats include the stacks above and below.
// Archives (lid 2994): the ARCC reading room is for consulting archival material, not general study seating, so it has no
// spot (see tests).
const SMALL_LIBRARIES: Spot[] = [
  { id: 'business-main', name: 'Business Library Main Floor', buildingId: 'business', floor: 'Main', level: 1, kind: 'library-floor', seats: 100, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'computers', 'natural-light'], profile: 'small-library', pull: 0.6, atTables: 0.85, confidence: 'low', tip: 'Small, cozy and bright, and open to all Western students. Busier by day and calmer in the evening.', vibe: ['cozy', 'sunny'] }, // sources: Ivey26, Thrive25
  { id: 'business-mezzanine', name: 'Business Library Mezzanine', buildingId: 'business', floor: 'Mezzanine', level: 2, kind: 'library-floor', seats: 65, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets', 'whiteboards'], profile: 'small-library', pull: 0.6, atTables: 0.15, confidence: 'low', tip: 'Silent desks with lamps over the main floor, plus the bookable group rooms.', vibe: ['cozy'] },
  { id: 'law-2', name: 'Law Library', buildingId: 'law', floor: '2nd', level: 2, kind: 'library-floor', seats: 190, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers'], profile: 'small-library', pull: -0.2, atTables: 0.95, confidence: 'low', gem: true, tip: 'Talking is fine here, though students describe it as very quiet and often nearly empty. Stairs and an elevator lead down to the stacks, which are a quiet zone.', vibe: ['cozy'] }, // sources: Ivey23
  // The rest of the 270 published seats: "individual study carrels with lamps and outlets" on the two stacks levels (lib.uwo.ca/law/studyspace.html). Half on each is a guess.
  { id: 'law-upper-stacks', name: 'Law Library Upper Stacks', buildingId: 'law', floor: 'Upper Stacks', level: 1, kind: 'library-floor', seats: 40, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'small-library', pull: -0.1, confidence: 'low', gem: true, tip: 'Desks for one between the shelves, each with a lamp and an outlet. Down the stairs or the elevator from the library.', vibe: ['cozy'] },
  { id: 'law-lower-stacks', name: 'Law Library Lower Stacks', buildingId: 'law', floor: 'Lower Stacks', level: 0, kind: 'library-floor', seats: 40, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'small-library', pull: -0.3, confidence: 'low', gem: true, tip: 'Desks for one between the shelves, each with a lamp and an outlet. Two flights down, by the stairs or the elevator from the library.', vibe: ['cozy'] },
  { id: 'music-2', name: 'Music Library', buildingId: 'music', floor: '2nd', level: 2, kind: 'library-floor', seats: 80, seatsSource: 'official', noise: 'social', amenities: ['outlets', 'computers', 'natural-light'], profile: 'small-library', pull: -0.6, atTables: 0.5, confidence: 'medium', tip: 'A bright room in Talbot College with big windows over the greenery. Talking is fine at the tables; the back room and the desks behind the stacks are quiet.', vibe: ['sunny', 'cozy'] }, // sources: Thrive25
  { id: 'education-ground', name: 'Education Resource Centre', buildingId: 'education', floor: 'Ground', level: 0, kind: 'library-floor', seats: 12, seatsSource: 'official', noise: 'quiet', amenities: ['computers', 'natural-light'], profile: 'small-library', atTables: 1, confidence: 'medium', tip: 'Quiet space for about 12 people, with a computer station. There is more seating down the hall.' }, // sources: ERC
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
  // "This room is only bookable by graduate students registered to access the Graduate Student Commons." They apply for it, so
  // being a graduate student isn't enough.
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
// King's main floor: 76 study stations, 24 reading chairs and 12 computers were announced when it reopened in November 2022.

const AFFILIATES: Spot[] = [
  { id: 'huron-library', name: 'Huron Library', buildingId: 'huron', floor: 'Main', kind: 'library-floor', seats: 100, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets'], profile: 'small-library', pull: -0.3, atTables: 0.9, confidence: 'low', gem: true, tip: 'Hard to find, with a cozy old-world feel. The Reading Room is quiet and has outlets at its tables; the Huron Commons next to it is for working together.', vibe: ['cozy'], groupMax: 6 }, // sources: Thrive25, Huron
  { id: 'huron-upper-stacks', name: 'Huron Upper Stacks', buildingId: 'huron', floor: 'Upper Stacks', level: -1, kind: 'library-floor', seats: 30, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'small-library', pull: -0.5, confidence: 'low', gem: true, tip: 'One level down from the Main floor, despite the name. Quiet carrels around the edge, and three study rooms that Huron takes bookings for.', vibe: ['cozy'] }, // sources: Huron (huronu.ca/library)
  { id: 'kings-ground', name: "King's Main Floor", buildingId: 'kings', floor: 'Main', kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'computers', 'food-allowed'], profile: 'small-library', pull: -0.4, atTables: 0.45, confidence: 'low', gem: true, tip: 'Collaborative floor with group rooms. Lidded drinks and snacks are fine, and there is a small cafe nearby.', vibe: ['group-friendly', 'food-nearby'], groupMax: 8 }, // sources: Kings, Thrive25
  { id: 'kings-upstairs', name: "King's Upstairs Silent Study", buildingId: 'kings', floor: '2nd', level: 2, kind: 'library-floor', seats: 80, seatsSource: 'estimated', noise: 'silent', amenities: ['outlets', 'natural-light'], profile: 'small-library', pull: -0.4, atTables: 0.4, confidence: 'low', gem: true, tip: 'Silent study reading rooms upstairs. A good fallback when main campus is full.', vibe: ['cozy'] }, // sources: Kings, Thrive25
  // The Beryl Ivey Library here closed in 2024 and was made into classrooms. The Academic Pavilion's lounge is documented, with photos: https://www.uwo.ca/fhs/fns/teaching-facilities/student-spaces.html
  // pull: nobody wrote about it, but few students are left on this campus.
  { id: 'brescia-pavilion', name: 'Academic Pavilion Lounge', buildingId: 'brescia', floor: '2nd', level: 2, kind: 'informal', seats: 28, seatsSource: 'estimated', noise: 'quiet', amenities: ['food-allowed', 'natural-light'], profile: 'faculty-lounge', pull: -0.6, atTables: 0.55, confidence: 'low', gem: true, tip: 'Upstairs in the Academic Pavilion, with floor-to-ceiling windows over the woods and a kitchenette. Mostly Food and Nutrition students.', vibe: ['sunny', 'cozy'], groupMax: 4 },
  { id: 'kings-student-life', name: "King's Student Life Centre", buildingId: 'kings-slc', floor: 'Main', level: 1, kind: 'informal', seats: 118, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', atTables: 0.6, confidence: 'low', tip: 'Two lounges with tables, booths by a fireplace and Cafe 54. They close now and then for events. Upstairs is a quiet Reflection Room.', vibe: ['food-nearby', 'group-friendly'] }, // sources: https://kings.uwo.ca/our-campus/campus-spaces/
];

// ---- Informal spots. confidence 'low' (estimated seats) unless noted. ----

const INFORMAL: Spot[] = [
  { id: 'ucc-atrium', name: 'UCC Atrium and Mustang Lounge', buildingId: 'ucc', floor: 'Main', level: 1, kind: 'informal', seats: 175, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'outlets'], profile: 'student-centre', pull: 0.2, atTables: 0.65, confidence: 'low', tip: 'Loud and central, with the food court right here. Most of the seats are in Mustang Lounge; the atrium has a recess with small tables along a bench.', vibe: ['food-nearby', 'group-friendly'], groupMax: 8 }, // sources: USC (about 150 in Mustang Lounge East by area, 25 on the bench)
  { id: 'ucc-spoke', name: 'The Spoke', buildingId: 'ucc', floor: 'Main', level: 1, kind: 'informal', seats: 220, seatsSource: 'official', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', atTables: 0.6, hours: { source: 'static', scheduleId: 'ucc-spoke' }, confidence: 'medium', tip: 'The campus cafe and bar. Booths by the tall windows, tables for four and long high tables. Events can take it over in the evening.', vibe: ['food-nearby', 'group-friendly', 'sunny'], groupMax: 8 }, // sources: https://westernusc.ca/services/thespoke/ (220 seats)
  { id: 'ucc-2nd-atrium', name: 'UCC 2nd Floor Atrium', buildingId: 'ucc', floor: '2nd', level: 2, kind: 'informal', seats: 30, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', pull: 0.2, atTables: 0.55, confidence: 'low', gem: true, tip: 'High tables along the railings over the atrium, and tables and lounge chairs by the big arched window over the main doors.', vibe: ['sunny', 'food-nearby'], groupMax: 4 }, // sources: virtualtour.uwo.ca
  { id: 'ucc-3rd', name: 'UCC 3rd Floor', buildingId: 'ucc', floor: '3rd', level: 3, kind: 'informal', seats: 120, seatsSource: 'estimated', noise: 'quiet', amenities: ['food-allowed'], profile: 'student-centre', pull: -0.3, atTables: 0.9, confidence: 'low', gem: true, tip: 'Quiet seating on the third floor of the student centre, where you can eat. The few cubicles go early.' }, // sources: Ivey26, which calls it open 24/7. The building's hours are approximate (data/hours.ts), so the tip makes no such claim
  { id: 'ucc-mustang-lounge', name: 'UCC 2nd Floor Lounges', buildingId: 'ucc', floor: '2nd', level: 2, kind: 'informal', seats: 80, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'food-allowed'], profile: 'student-centre', pull: -0.3, atTables: 0.7, confidence: 'low', gem: true, tip: 'The upper level of Mustang Lounge, the couches of the Fireplace Lounge, and Club Space 260 when nobody has booked it. Usually quieter than downstairs, and often has open seats.', vibe: ['cozy', 'food-nearby'] }, // sources: Thrive25, Thrive21, USC
  { id: 'ssc-basement', name: 'Social Science Basement', buildingId: 'ssc', floor: 'Basement', level: -1, kind: 'informal', seats: 50, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'food-allowed'], profile: 'faculty-lounge', pull: 0.9, atTables: 1, confidence: 'low', gem: true, tip: 'Dim, brick-walled and roomy enough to pace, with Cafe Social and vending machines nearby.', groupMax: 4 }, // sources: Ivey26, food.uwo.ca/cafe-social
  { id: 'ssc-reading-room', name: 'Social Science Reading Room 1051', buildingId: 'ssc', floor: 'Basement', level: -1, kind: 'informal', seats: 100, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', pull: 0.9, atTables: 0.75, onlyFor: 'Social Science undergraduates', access: { programs: ['social-science', 'anthropology'], level: 'undergraduate' }, hours: { source: 'static', scheduleId: 'ssc-reading-room' }, confidence: 'low', tip: 'Your student card opens the door. Desks, long tables, a window counter and armchairs.' }, // sources: https://ssc.uwo.ca/undergraduate/Reading_Room.html
  { id: 'ssc-group-rooms', name: 'Social Science Group Rooms 1051', buildingId: 'ssc', floor: 'Basement', level: -1, kind: 'informal', seats: 28, seatsSource: 'official', noise: 'social', amenities: ['whiteboards', 'computers'], profile: 'faculty-lounge', onlyFor: 'Social Science undergraduates', access: { programs: ['social-science', 'anthropology'], level: 'undergraduate' }, bookAt: 'https://calendar.lib.uwo.ca/reserve/socialscience', hours: { source: 'static', scheduleId: 'ssc-reading-room' }, confidence: 'medium', tip: 'Four rooms for 7 inside the Reading Room, booked online up to two weeks ahead. Your student card then opens the door.', vibe: ['group-friendly'], groupMax: 7 }, // sources: ssts.uwo.ca/roombooking
  { id: 'ssc-group-rooms-1014', name: 'Social Science Group Rooms 1014', buildingId: 'ssc', floor: 'Basement', level: -1, kind: 'informal', seats: 16, seatsSource: 'official', noise: 'social', amenities: ['whiteboards', 'computers'], profile: 'faculty-lounge', onlyFor: 'Social Science undergraduates', access: { programs: ['social-science', 'anthropology'], level: 'undergraduate' }, bookAt: 'https://calendar.lib.uwo.ca/reserve/socialscience', confidence: 'medium', tip: 'Two rooms for 8, booked online up to two weeks ahead. Your student card then opens the door.', vibe: ['group-friendly'], groupMax: 8 }, // sources: ssts.uwo.ca/roombooking
  { id: 'ssc-2nd', name: 'Social Science 2nd Floor', buildingId: 'ssc', floor: '2nd', level: 2, kind: 'informal', seats: 30, seatsSource: 'estimated', noise: 'social', amenities: ['outlets'], profile: 'faculty-lounge', pull: 0.9, atTables: 0.4, confidence: 'low', tip: 'Armchairs and benches by the orange columns next to Room 2050, just inside the main entrance, and a few booths.', groupMax: 4 }, // sources: virtualtour.uwo.ca; the Registrar's list of study spaces, November 2021
  { id: 'ssc-3rd', name: 'Social Science 3rd Floor', buildingId: 'ssc', floor: '3rd', level: 3, kind: 'informal', seats: 16, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'faculty-lounge', pull: 0.9, atTables: 1, confidence: 'low', gem: true, tip: 'A few booths around the main stairs.', groupMax: 4 }, // sources: the Registrar's list of study spaces, November 2021
  { id: 'ssc-anthropology', name: 'Anthropology Study Rooms', buildingId: 'ssc', floor: '3rd', level: 3, kind: 'informal', seats: 32, seatsSource: 'official', noise: 'social', amenities: [], profile: 'faculty-lounge', onlyFor: 'Anthropology students', access: { programs: ['anthropology'] }, bookAt: 'https://calendar.lib.uwo.ca/reserve/anthropology', confidence: 'medium', tip: 'Four rooms for 8, booked online. Pick up the key at the department office, room 3326.', vibe: ['group-friendly'], groupMax: 8 },
  { id: 'ssc-grad-rooms', name: 'Social Science Graduate Rooms', buildingId: 'ssc', floor: '4th', level: 4, kind: 'informal', seats: 18, seatsSource: 'official', noise: 'social', amenities: [], profile: 'faculty-lounge', onlyFor: 'Social Science graduate students', access: { programs: ['social-science', 'anthropology'], level: 'graduate' }, bookAt: 'https://calendar.lib.uwo.ca/reserve/socialsciencegraduate', hours: { source: 'static', scheduleId: 'any-hour' }, confidence: 'medium', tip: 'Rooms 4095, 4096 and 4097, for 6 each. Your student card opens them at any hour.', vibe: ['group-friendly'], groupMax: 6 }, // sources: https://ssc.uwo.ca/graduate/study_rooms.html
  { id: 'somerville-house', name: 'Somerville House Lounge', buildingId: 'somerville', floor: 'Ground', level: 0, kind: 'informal', seats: 119, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light', 'food-allowed'], profile: 'student-centre', pull: -0.2, atTables: 0.7, confidence: 'low', tip: "The commons and lounge across from Lucy's, with outlets all around and food counters next to them. Better for company than deep focus.", vibe: ['group-friendly', 'food-nearby'] }, // sources: Ivey26, Thrive23, Thrive24, uwo.ca/fm Somerville renovation
  // No published source. Access outside business hours may be limited.
  { id: 'wirb-main', name: 'WIRB Study Spaces', buildingId: 'wirb', floor: 'Main', level: 1, kind: 'informal', seats: 60, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 0.6, confidence: 'low', gem: true, tip: 'Seating on the main floor of the research building on the north side of campus.', vibe: ['sunny'] },
  { id: 'pab-lounge', name: 'Physics Atrium', buildingId: 'pab', floor: 'Lower level', level: 0, kind: 'informal', seats: 50, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'faculty-lounge', pull: -1, atTables: 0.1, confidence: 'low', gem: true, tip: 'Couches along the stone walls and two long high tables, all under a glass roof. Usually very quiet.', groupMax: 5 }, // sources: PAB, Venues, Thrive23
  { id: 'pab-upper-atrium', name: 'Physics Upper Atrium', buildingId: 'pab', floor: 'Main', level: 1, kind: 'informal', seats: 40, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', pull: -1, atTables: 0.4, confidence: 'low', gem: true, tip: 'Couches along the edge that looks down into the lower atrium, and tables behind them. Usually very quiet.', vibe: ['sunny'], groupMax: 4 }, // sources: Venues, Thrive23
  { id: 'spencer-davincis', name: "DaVinci's Cafe", buildingId: 'spencer', floor: 'Lower level', level: 0, kind: 'informal', seats: 98, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', atTables: 0.85, confidence: 'low', tip: "Engineering's cafeteria: tables, booths and a row of floor-to-ceiling windows at the far end. Packed at lunch, calmer after.", vibe: ['sunny', 'food-nearby', 'group-friendly'], groupMax: 8 }, // sources: food.uwo.ca/davincis-cafe; 98 seats when the room opened: eng.uwo.ca/news/newsletter/nov05/daVinci.htm
  { id: 'ues-lounge', name: 'UES Lounge', buildingId: 'spencer', floor: 'Main', level: 1, kind: 'informal', seats: 20, seatsSource: 'estimated', noise: 'social', amenities: [], profile: 'faculty-lounge', onlyFor: 'Engineering undergraduates', access: { programs: ['engineering'], level: 'undergraduate' }, confidence: 'low', tip: "The engineering society's small lounge, room 1001. Good company, not the best place to get work done.", vibe: ['cozy'] }, // sources: the First Year Engineering Guide, eng.uwo.ca
  { id: 'thompson-halls', name: 'Thompson Eng Halls', buildingId: 'thompson', floor: 'Main', level: 1, kind: 'informal', seats: 100, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', pull: 0.5, atTables: 1, confidence: 'low', tip: 'Bright halls with windows all along them, busy with engineering students.', vibe: ['sunny'] }, // sources: Ivey23
  // The Ivey ground floor, from the architects' furnished plan (data/floors/ivey.ts). Any student can use the tables in the halls: https://www.hercampus.com/school/western/places-study-around-western-and-london/
  { id: 'ivey-hall', name: 'Ivey Great Hall', buildingId: 'ivey', floor: 'Main', level: 1, kind: 'informal', seats: 159, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed', 'natural-light'], profile: 'faculty-lounge', pull: 1, atTables: 0.6, confidence: 'low', tip: 'Round tables and couches by the main entrance and Starbucks, and more tables, with outlets, in the window nooks around the courtyard.', vibe: ['sunny', 'food-nearby', 'group-friendly'], groupMax: 5 },
  { id: 'ivey-dining-hall', name: 'Ivey Dining Hall', buildingId: 'ivey', floor: 'Main', level: 1, kind: 'informal', seats: 192, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', atTables: 1, confidence: 'low', tip: 'Long tables beside the Ivey Eatery. Full of people eating at lunch, and booked for an event now and then.', vibe: ['food-nearby', 'group-friendly'], groupMax: 16 },
  { id: 'ivey-breakouts', name: 'Ivey Breakout Rooms', buildingId: 'ivey', floor: 'Main', level: 1, kind: 'informal', seats: 54, seatsSource: 'estimated', noise: 'social', amenities: [], profile: 'faculty-lounge', atTables: 1, onlyFor: 'Ivey students', access: { programs: ['business'] }, hours: { source: 'static', scheduleId: 'any-hour' }, confidence: 'low', tip: 'Glass rooms for groups around the courtyard, with more at the front of the classrooms. Ivey student cards open them at any hour.', vibe: ['group-friendly'], groupMax: 6 }, // sources: the facilities page in data/hours.ts; seats are a table for six in each of the nine rooms on the plan
  { id: 'sei-atrium', name: 'SEI Main Floor', buildingId: 'sei', floor: 'Main', level: 1, kind: 'informal', seats: 185, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light', 'food-allowed'], profile: 'faculty-lounge', pull: 0.9, atTables: 0.6, confidence: 'low', gem: true, tip: 'The Collaboration Space has the most tables, and Founders Cafe is beside it. Bright in the morning. Popular seats fill by mid-morning, and an event can close the Collaboration Space.', vibe: ['sunny', 'food-nearby'] }, // sources: Ivey26, Thrive25
  { id: 'sei-grand-hall', name: 'SEI Grand Hall', buildingId: 'sei', floor: 'Main', level: 1, kind: 'informal', seats: 96, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', pull: 0.9, atTables: 1, confidence: 'low', tip: 'Tables for six under tall windows, with sunset views to the west. Closed to study when there is an event or an exam.' }, // booked as SEI 1110, "Main Event Space", for 420; Conference Services lists the Grand Hall for 400
  { id: 'rec-centre-lounge', name: 'Rec Centre Lounge', buildingId: 'rec-centre', floor: 'Level 3', level: 3, kind: 'informal', seats: 60, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'sports-centre', confidence: 'low', tip: 'Benches and a counter by the tall windows of the atrium, behind the Welcome Desk, with charging stations. Jugo Juice is at the entrance.', vibe: ['sunny', 'group-friendly'] }, // sources: uwo.ca/campusrec walking tour
  { id: 'fims-nursing-atrium', name: 'FIMS & Nursing Atrium', buildingId: 'fims-nursing', floor: '1st', level: 1, kind: 'informal', seats: 63, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 0.4, confidence: 'low', gem: true, tip: 'Round tables, high tables and armchairs in a tall, bright atrium, often bustling in term. There is no food in the building.', vibe: ['sunny'], groupMax: 4 }, // sources: FNB, Ivey23
  { id: 'fims-nursing-2', name: 'FIMS & Nursing 2nd Floor', buildingId: 'fims-nursing', floor: '2nd', level: 2, kind: 'informal', seats: 32, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', atTables: 0.3, confidence: 'low', gem: true, tip: 'A counter and small tables along the railing over the atrium, and benches by the classrooms.', vibe: ['sunny'], groupMax: 2 }, // sources: FNB
  { id: 'fims-commons', name: 'FIMS Creative Commons', buildingId: 'fims-nursing', floor: '2nd', level: 2, kind: 'informal', seats: 22, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', onlyFor: 'FIMS undergraduates', access: { programs: ['fims'], level: 'undergraduate' }, confidence: 'low', tip: 'Pink and grey armchairs around white tables, and two high tables, by the glass doors at the north entrance. It has no door of its own.', vibe: ['sunny', 'group-friendly'], groupMax: 6 }, // sources: academicadvising.fims.uwo.ca, virtualtour.uwo.ca
  { id: 'fims-nursing-stairs', name: 'FIMS & Nursing Staircase Nook', buildingId: 'fims-nursing', floor: '3rd', level: 3, kind: 'informal', seats: 30, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 0.75, confidence: 'low', gem: true, tip: 'Climb the grand staircases to a quiet, secluded corner outside the graduate space, with a railing over the atrium.', vibe: ['cozy', 'sunny'], groupMax: 2 }, // sources: Ivey23, FNB
  { id: 'fims-grad-library', name: 'FIMS Graduate Library', buildingId: 'fims-nursing', floor: '3rd', level: 3, kind: 'informal', seats: 37, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', atTables: 0.7, onlyFor: 'FIMS graduate students', access: { programs: ['fims'], level: 'graduate' }, hours: { source: 'static', scheduleId: 'fims-grad-library' }, confidence: 'low', tip: 'Room 3020: tables, carrels and armchairs beside a terrace, and meeting rooms to book.' }, // sources: https://lib.fims.uwo.ca/our-space/
  // Lecture halls: large rooms students use to study when no class is scheduled. data/bookings.ts has what they are booked for this term.
  // Nobody says whether they are unlocked in between, so all are low confidence, with default-academic hours (approximate).
  // Which halls to list is our own pick of well-known big halls in these buildings (not verified against a source).
  // Seats: NSC 145 from [IPB]; SSC 2050 and PAB 106 from [Venues]. The 395 are published for "the Middlesex amphitheatre"
  // (londontourism.ca/western-university), which we take to be its largest classroom, 110.
  { id: 'nsc-lecture-halls', name: 'Natural Sciences Lecture Hall 145', buildingId: 'nsc', floor: 'Main', level: 1, kind: 'informal', seats: 690, seatsSource: 'official', noise: 'quiet', amenities: [], profile: 'lecture-hall', closed: { from: '2027-01-01', reason: 'Out of use ahead of the demolition of the building' }, confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first. Taylor Library is attached to this building.' },
  { id: 'middlesex-lecture-halls', name: 'Middlesex Lecture Hall 110', buildingId: 'middlesex', floor: 'Main', level: 1, kind: 'informal', seats: 395, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },
  { id: 'ssc-lecture-halls', name: 'Social Science Lecture Hall 2050', buildingId: 'ssc', floor: '2nd', level: 2, kind: 'informal', seats: 448, seatsSource: 'official', noise: 'quiet', amenities: [], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },
  { id: 'pab-lecture-halls', name: 'Physics Lecture Hall 106', buildingId: 'pab', floor: 'Main', level: 1, kind: 'informal', seats: 96, seatsSource: 'official', noise: 'quiet', amenities: ['outlets', 'natural-light'], profile: 'lecture-hall', confidence: 'low', gem: true, tip: 'Only usable when no class is scheduled, so check the door schedule first.' },

  // Computer Science's rooms in Middlesex College: https://sts.uwo.ca/facilities/cs/index.html
  { id: 'cs-commons', name: 'CS Collaboration Space', buildingId: 'middlesex', floor: '3rd', level: 3, kind: 'informal', seats: 30, seatsSource: 'official', noise: 'social', amenities: ['outlets', 'printing', 'natural-light'], profile: 'faculty-lounge', atTables: 0.8, onlyFor: 'upper-year Computer Science students', access: { programs: ['computer-science'], some: true }, confidence: 'medium', tip: 'Room 325. Three round tables with a screen each, a long table and a counter by the windows. Your student card opens the door.', vibe: ['group-friendly', 'sunny'], groupMax: 6 },
  { id: 'cs-labs', name: 'CS Labs', buildingId: 'middlesex', floor: '2nd', level: 2, kind: 'informal', seats: 105, seatsSource: 'estimated', noise: 'quiet', amenities: ['computers', 'printing'], profile: 'faculty-lounge', onlyFor: 'Computer Science students', access: { programs: ['computer-science'] }, confidence: 'low', tip: 'Rooms 230, 235, 240 and 244. Free to work in when no class has the lab, and your student card opens the door.' },

  // Natural Sciences' tables: nobody publishes how many. The Registrar's list of study spaces (November 2021) has "around room 110" and "around room 120".
  { id: 'nsc-tables', name: 'Natural Sciences Tables', buildingId: 'nsc', floor: 'Main', level: 1, kind: 'informal', seats: 100, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed'], profile: 'student-centre', atTables: 1, confidence: 'low', tip: "The food hall's tables, and more by Einstein's outside Taylor Library. The building's lecture halls and lobby are out of use from January 2027, ahead of its demolition, so check that the food hall is open. Einstein's stays.", vibe: ['food-nearby', 'group-friendly'] }, // sources: Thrive24, Ivey26

  { id: 'thames-atrium', name: 'Thames Hall Atrium', buildingId: 'thames-hall', floor: '2nd', level: 2, kind: 'informal', seats: 130, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', pull: -0.3, atTables: 0.85, confidence: 'low', gem: true, tip: 'A tall atrium under a glass roof with tables from wall to wall, and a counter with stools along the wooden wall. Closed for an event now and then.', vibe: ['sunny', 'group-friendly'], groupMax: 6 }, // sources: uwo.ca/fm Thames Hall, Thrive23, Ivey26
  { id: 'thames-3', name: 'Thames Hall 3rd Floor', buildingId: 'thames-hall', floor: '3rd', level: 3, kind: 'informal', seats: 26, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', pull: -0.3, atTables: 0.5, confidence: 'low', tip: 'Green armchairs in glass bays that hang over the atrium, and seats at the hallway windows.', vibe: ['sunny', 'cozy'], groupMax: 4 }, // sources: uwo.ca/fm Thames Hall, the virtual tour

  { id: 'ncb-atrium', name: 'North Campus Atrium', buildingId: 'ncb', floor: 'Main', level: 1, kind: 'informal', seats: 70, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed', 'natural-light'], profile: 'faculty-lounge', atTables: 0.85, confidence: 'low', gem: true, tip: 'Tables by Purples Cafe and a counter with stools at the floor-to-ceiling windows, under a hall three floors high.', vibe: ['sunny', 'food-nearby'], groupMax: 4 }, // sources: food.uwo.ca/purples-cafe, teeplearch.com
  { id: 'ncb-commons', name: 'North Campus 2nd Floor', buildingId: 'ncb', floor: '2nd', level: 2, kind: 'informal', seats: 55, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 0.35, confidence: 'low', gem: true, tip: 'The learning commons outside the Dean of Science: benches with small tables, high-backed booths and a counter along the windows.', vibe: ['sunny'], groupMax: 4 }, // sources: nicholsonsheffield.ca
  { id: 'ncb-science-rooms', name: 'Science Student Rooms', buildingId: 'ncb', floor: '2nd', level: 2, kind: 'informal', seats: 16, seatsSource: 'official', noise: 'social', amenities: ['outlets', 'whiteboards'], profile: 'faculty-lounge', onlyFor: 'Science and Medical Science undergraduates', access: { programs: ['science', 'computer-science'], level: 'undergraduate' }, bookAt: 'https://calendar.sci.uwo.ca/reserve/ncb-collab', confidence: 'medium', tip: 'Rooms 210 and 220, for groups of 4 to 8. Book a day or more ahead and check in at reception, room 200.', vibe: ['group-friendly'], groupMax: 8 }, // sources: uwo.ca/sci booking page

  { id: 'aceb-2nd', name: 'Amit Chakma Eng 2nd Floor', buildingId: 'aceb', floor: '2nd', level: 2, kind: 'informal', seats: 80, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'food-allowed', 'natural-light'], profile: 'faculty-lounge', atTables: 0.45, confidence: 'low', gem: true, tip: 'Long counters and tables along a wall of windows over Western Road, with leather armchairs around the atrium.', vibe: ['sunny', 'group-friendly'], groupMax: 6 }, // sources: virtualtour.uwo.ca, perkinswill.com, Thrive24
  { id: 'aceb-atrium', name: 'Amit Chakma Eng Atrium', buildingId: 'aceb', floor: 'Ground', level: 0, kind: 'informal', seats: 26, seatsSource: 'estimated', noise: 'social', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 1, confidence: 'low', tip: 'Small tables and wooden benches along an old stone wall, and a few more tables down the hall by the west windows.', groupMax: 4 }, // sources: virtualtour.uwo.ca; the architects' photo of the hall
  { id: 'cmlp-atrium', name: 'Richard Dillon Atrium', buildingId: 'cmlp', floor: 'Main', level: 1, kind: 'informal', seats: 16, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', atTables: 0.25, confidence: 'low', gem: true, tip: 'High tables with stools along a wall of plants, in a narrow atrium several floors high.', vibe: ['sunny'], groupMax: 4 }, // sources: virtualtour.uwo.ca

  { id: 'igab-atrium', name: 'IGAB Atrium', buildingId: 'igab', floor: 'Ground', level: 0, kind: 'informal', seats: 48, seatsSource: 'estimated', noise: 'quiet', amenities: ['natural-light'], profile: 'faculty-lounge', pull: -0.6, atTables: 1, confidence: 'low', gem: true, tip: 'Tables for four under a glass roof, with trees and an old stone college wall on one side. Closed for an event now and then.', vibe: ['sunny', 'cozy'], groupMax: 4 }, // sources: The Gazette, August 2017

  { id: 'uc-commons-2', name: 'University College 2nd Floor', buildingId: 'university-college', floor: '2nd', level: 2, kind: 'informal', seats: 22, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'Armchairs in pairs along the windows, blue sofas and a counter with outlets, by the stairs under the tower.', vibe: ['cozy', 'sunny'], groupMax: 3 }, // sources: uwo.ca/arts photos and section
  { id: 'uc-commons-3', name: 'University College 3rd Floor', buildingId: 'university-college', floor: '3rd', level: 3, kind: 'informal', seats: 16, seatsSource: 'estimated', noise: 'social', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'A high counter with outlets, and blue sofas, across from the doors of Conron Hall.', vibe: ['sunny'], groupMax: 3 },
  { id: 'uc-commons-4', name: 'University College 4th Floor', buildingId: 'university-college', floor: '4th', level: 4, kind: 'informal', seats: 14, seatsSource: 'estimated', noise: 'quiet', amenities: ['outlets', 'natural-light'], profile: 'faculty-lounge', confidence: 'low', gem: true, tip: 'The top of the commons, with a counter that looks down through all three floors.', vibe: ['sunny'], groupMax: 2 },

  { id: 'hsb-tims', name: 'Health Sciences Tim Hortons', buildingId: 'hsb', floor: 'Main', level: 1, kind: 'informal', seats: 40, seatsSource: 'estimated', noise: 'social', amenities: ['food-allowed', 'natural-light'], profile: 'student-centre', atTables: 1, confidence: 'low', tip: 'Tables beside the Tim Hortons, by the windows. The Hub for Health Sciences students is being rebuilt and opens again in 2027.', vibe: ['food-nearby'], groupMax: 4 }, // sources: food.uwo.ca, uwo.ca/fhs/about/thehub.html
  { id: 'hsb-research-commons', name: 'Health Studies Research Commons', buildingId: 'hsb', floor: '3rd', level: 3, kind: 'informal', seats: 35, seatsSource: 'official', noise: 'quiet', amenities: ['outlets'], profile: 'faculty-lounge', onlyFor: 'Health Studies graduate students', access: { programs: ['health-studies'], level: 'graduate' }, bookAt: 'https://calendar.lib.uwo.ca/reserve/healthsciencesresearchcommons', confidence: 'medium', tip: 'Eight spaces in room 322, for 1 to 6 people, booked up to two months ahead. There are ten desks to book in room 408 too.', groupMax: 6 }, // sources: uwo.ca/fhs/shs/about/research_book.html

  { id: 'law-common-room', name: 'Law Student Common Room', buildingId: 'law', floor: 'Basement', level: -1, kind: 'informal', seats: 30, seatsSource: 'estimated', noise: 'social', amenities: [], profile: 'faculty-lounge', atTables: 0.55, onlyFor: 'Law students', access: { programs: ['law'] }, confidence: 'low', tip: 'Where law students take a break between classes, downstairs from the library.', vibe: ['cozy'] }, // sources: law.uwo.ca, the 2026 Law O-Week guide
];

export const SPOTS: readonly Spot[] = [
  ...WELDON_FLOORS,
  ...TAYLOR_FLOORS,
  ...SMALL_LIBRARIES,
  ...ROOMS,
  ...AFFILIATES,
  ...INFORMAL,
];
