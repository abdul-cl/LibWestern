import { fetchJson } from '@/lib/map/fetchJson';
import type { CampusData } from '@/lib/map/types';
import { parseCampus } from '@/lib/map/validate';

export const CAMPUS_ERROR = "Couldn't load the campus map";
export const CAMPUS_URL = '/campus.json';

// About 1 MB, so it gets longer than an API call on a weak connection.
const CAMPUS_TIMEOUT_MS = 30_000;

export async function loadCampus(signal: AbortSignal): Promise<CampusData> {
  try {
    return await fetchJson(CAMPUS_URL, parseCampus, { signal, timeoutMs: CAMPUS_TIMEOUT_MS });
  } catch {
    throw new Error(CAMPUS_ERROR);
  }
}
