import type { SpotView } from '@/lib/service';
import type { CampusData } from '@/lib/map/types';

/** Returns the spots array of a /api/spots body, or null when the shape is wrong. */
export function parseSpotsBody(body: unknown): SpotView[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const spots = (body as { spots?: unknown }).spots;
  return Array.isArray(spots) ? (spots as SpotView[]) : null;
}

/** True when a /campus.json body has the parts the scene needs. */
export function isCampusData(body: unknown): body is CampusData {
  if (typeof body !== 'object' || body === null) return false;
  const b = body as { buildings?: unknown; bounds?: unknown };
  return Array.isArray(b.buildings) && typeof b.bounds === 'object' && b.bounds !== null;
}
