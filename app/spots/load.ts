import { buildPlaces, type Place } from '@/components/spots/places';
import type { Me } from '@/lib/access';
import type { RoomStatus } from '@/lib/libcal/grid';
import { getRooms, getSpotsView, type SpotView } from '@/lib/service';
import { torontoParts } from '@/lib/time';

/** Each room's free times that day, by LibCal room id. Asked for only where live bookings are known. */
async function roomTimes(views: readonly SpotView[], at: Date): Promise<Map<number, RoomStatus>> {
  const lids = new Set(views.flatMap(({ spot, estimate }) => (spot.libcal && estimate.percent !== null ? [spot.libcal.lid] : [])));
  const { dateISO } = torontoParts(at);
  const answers = await Promise.allSettled([...lids].map(lid => getRooms(lid, dateISO)));
  return new Map(answers.flatMap(a => (a.status === 'fulfilled' ? a.value.rooms : [])).map(r => [r.eid, r]));
}

/** Every building at that time, as it is for `me`, or null when there is nothing to show. */
export async function loadPlaces(at: Date, me?: Me): Promise<Place[] | null> {
  try {
    const views = await getSpotsView(at);
    const places = buildPlaces(views, at, await roomTimes(views, at), me);
    return places.length > 0 ? places : null;
  } catch (e) {
    console.error('[spots] could not load the page:', e);
    return null;
  }
}
