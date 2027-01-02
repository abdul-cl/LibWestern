// Regenerates public/campus.json from OpenStreetMap (Overpass API) and data/heights.json. Run: npm run campus:fetch
// Data (c) OpenStreetMap contributors, ODbL, and the Government of Ontario, Open Government Licence - Ontario.
// Never overwrites the committed file with a bad result.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CAMPUS_OVERRIDES, MAP_ALIASES, onMap, UNMATCHED_OK } from '@/data/campus-overrides';
import { SPOTS } from '@/data/spots';
import { BUILDINGS } from '@/data/buildings';
import HEIGHTS from '@/data/heights.json';
import { HEIGHTS_CREDIT, MAP_CREDIT } from '@/lib/map/credits';
import { centroid, clipLine, clipPolygon, heightFromTags, ORIGIN, pointInPolygon, polygonArea, project } from '@/lib/map/geo';
import type { Rect } from '@/lib/map/geo';
import type { CampusArea, CampusBuilding, CampusData, CampusRoad, XZ } from '@/lib/map/types';
import type { Building, Spot } from '@/lib/types';

export const BBOX = { south: 42.9935, west: -81.295, north: 43.017, east: -81.254 } as const;
export const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
] as const;
const USER_AGENT = 'LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)';
const MAX_ATTEMPTS = 6;
const BASE_BACKOFF_MS = 5000;
const MIN_AREA_M2 = 15;
const NEAREST_MAX_M = 80;
const MIN_BUILDINGS = 100;
/** The lowest storeys at Western: the levels of Taylor's book stacks, 7'6" each (m). */
const LOWEST_STOREY = 2.3;
export const ATTRIBUTION = `${MAP_CREDIT}. ${HEIGHTS_CREDIT}`;

export function overpassQuery(): string {
  const b = `(${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east})`;
  const both = (filter: string) => `way${filter}${b};\nrelation${filter}${b};`;
  return [
    '[out:json][timeout:120];',
    '(',
    both('[building]'),
    `way[highway~"^(primary|secondary|tertiary|residential|unclassified|service|footway|path|pedestrian|cycleway|steps)$"]${b};`,
    both('[landuse~"grass|recreation_ground"]'),
    both('[leisure~"park|pitch|garden"]'),
    both('[natural=water]'),
    both('[waterway=riverbank]'),
    both('[amenity=university]'),
    ');',
    'out geom;',
  ].join('\n');
}

// ---- Overpass response shapes (only what we read) ----

interface LatLon { lat: number; lon: number }
interface OsmMember { type?: string; role?: string; geometry?: LatLon[] }
interface OsmElement {
  type: 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: OsmMember[];
}

function isLatLonArray(v: unknown): v is LatLon[] {
  return Array.isArray(v) && v.every((p) => p && typeof p === 'object' && typeof (p as LatLon).lat === 'number' && typeof (p as LatLon).lon === 'number');
}

function parseElements(json: unknown): OsmElement[] {
  const raw = (json as { elements?: unknown } | null)?.elements;
  if (!Array.isArray(raw)) return [];
  const out: OsmElement[] = [];
  for (const e of raw as Record<string, unknown>[]) {
    if ((e?.type !== 'way' && e?.type !== 'relation') || typeof e.id !== 'number') continue;
    out.push({
      type: e.type,
      id: e.id,
      tags: (e.tags as Record<string, string> | undefined) ?? {},
      geometry: isLatLonArray(e.geometry) ? e.geometry : undefined,
      members: Array.isArray(e.members) ? (e.members as OsmMember[]).map((m) => ({ type: m.type, role: m.role, geometry: isLatLonArray(m.geometry) ? m.geometry : undefined })) : undefined,
    });
  }
  return out;
}

const toXZ = (g: LatLon[]): XZ[] => g.map((p) => project(p.lat, p.lon));
const sameXZ = (a: XZ, b: XZ) => a[0] === b[0] && a[1] === b[1];

/** Join way segments end-to-end into closed rings (relation members come as separate ways). */
function stitchRings(segments: XZ[][]): XZ[][] {
  const pool = segments.filter((s) => s.length >= 2).map((s) => [...s]);
  const rings: XZ[][] = [];
  while (pool.length) {
    let cur = pool.shift()!;
    let grew = true;
    while (grew && !sameXZ(cur[0], cur[cur.length - 1])) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const s = pool[i];
        const end = cur[cur.length - 1];
        if (sameXZ(s[0], end)) cur = cur.concat(s.slice(1));
        else if (sameXZ(s[s.length - 1], end)) cur = cur.concat([...s].reverse().slice(1));
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (cur.length >= 4 && sameXZ(cur[0], cur[cur.length - 1])) rings.push(cur.slice(0, -1));
  }
  return rings;
}

interface Outline {
  ring: XZ[];
  holes: XZ[][];
}

/** The outlines of a closed way or a multipolygon relation, largest first, each with the holes inside it. */
function outlines(el: OsmElement): Outline[] {
  if (el.type === 'way') {
    const g = el.geometry;
    if (!g || g.length < 4) return [];
    const xz = toXZ(g);
    if (!sameXZ(xz[0], xz[xz.length - 1])) return [];
    return [{ ring: xz.slice(0, -1), holes: [] }];
  }
  const members = (el.members ?? []).filter((m) => m.type === 'way' && m.geometry);
  const stitched = (role: string) => stitchRings(members.filter((m) => m.role === role).map((m) => toXZ(m.geometry!)));
  const parts: Outline[] = stitched('outer')
    .sort((a, b) => polygonArea(b) - polygonArea(a))
    .map((ring) => ({ ring, holes: [] }));
  for (const hole of stitched('inner')) {
    const owner = parts.length === 1 ? parts[0] : parts.find((p) => pointInPolygon(centroid(hole), p.ring));
    owner?.holes.push(hole);
  }
  return parts;
}

const MAJOR = new Set(['primary', 'secondary', 'tertiary']);
const MINOR = new Set(['residential', 'unclassified', 'service']);

function surfaceKind(tags: Record<string, string>): CampusArea['kind'] | null {
  if (tags.natural === 'water' || tags.waterway === 'riverbank') return 'water';
  if (tags.leisure === 'pitch') return 'pitch';
  if (/^(grass|recreation_ground)$/.test(tags.landuse ?? '') || /^(park|garden)$/.test(tags.leisure ?? '')) return 'grass';
  return null;
}

/** University land counts as campus whatever its surface, so one outline can be two areas. */
function areaKinds(tags: Record<string, string>): CampusArea['kind'][] {
  const surface = surfaceKind(tags);
  const kinds: CampusArea['kind'][] = tags.amenity === 'university' ? ['campus'] : [];
  if (surface) kinds.push(surface);
  return kinds;
}

/** The query bbox in local metres; the map's extent. */
export function projectedBbox(): Rect {
  const [minX, maxZ] = project(BBOX.south, BBOX.west);
  const [maxX, minZ] = project(BBOX.north, BBOX.east);
  return { minX, maxX, minZ, maxZ };
}

const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function buildCampusData(
  overpassJson: unknown,
  spotBuildings: readonly Building[],
  overrides: Record<string, string>,
  aliases: Record<string, string> = {},
): { data: CampusData; unmatched: string[] } {
  // Mirrors need not agree on element order; sorting keeps the output the same for the same data.
  const elements = parseElements(overpassJson).sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id);

  // Overpass returns whole ways, some reaching kilometres past the bbox: clip to it.
  const rect = projectedBbox();
  const areas: CampusArea[] = [];
  const roads: CampusRoad[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    if (tags.building === undefined && el.type === 'way' && tags.highway && el.geometry && el.geometry.length >= 2) {
      const kind: CampusRoad['kind'] = MAJOR.has(tags.highway) ? 'major' : MINOR.has(tags.highway) ? 'minor' : 'path';
      for (const line of clipLine(toXZ(el.geometry), rect)) roads.push({ kind, width: kind === 'major' ? 12 : kind === 'minor' ? 7 : 3, line });
      continue;
    }
    if (tags.building !== undefined) continue;
    const kinds = areaKinds(tags);
    if (!kinds.length) continue;
    for (const outline of outlines(el)) {
      const ring = clipPolygon(outline.ring, rect);
      if (ring.length) for (const kind of kinds) areas.push({ kind, ring });
    }
  }

  const campusRings = areas.filter((a) => a.kind === 'campus').map((a) => a.ring);
  const buildings: CampusBuilding[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    if (tags.building === undefined) continue;
    outlines(el).forEach(({ ring, holes }, part) => {
      if (polygonArea(ring) < MIN_AREA_M2) return;
      const [cx, cz] = centroid(ring);
      if (cx < rect.minX || cx > rect.maxX || cz < rect.minZ || cz > rect.maxZ) return;
      const campus = campusRings.some((c) => pointInPolygon([cx, cz], c));
      const { height, levels } = heightFromTags(tags, campus);
      // The largest part keeps the plain OSM id, so overrides find it.
      const osmId = `${el.type}/${el.id}${part ? `/${part + 1}` : ''}`;
      const b: CampusBuilding = { osmId, ring, height, levels, campus };
      if (tags.name) b.name = tags.name;
      if (holes.length) b.holes = holes;
      buildings.push(b);
    });
  }

  // ---- match LibWestern buildings to footprints ----
  const centroids = buildings.map((b) => centroid(b.ring));
  interface Claim { id: string; index: number; d: number; override: boolean }
  const claims: Claim[] = [];
  const unmatched: string[] = [];
  for (const lb of spotBuildings) {
    if (lb.id in aliases) continue; // shown as part of another building; never claims a footprint itself
    const p = project(lb.coords.lat, lb.coords.lng);
    const ov = overrides[lb.id];
    let index = -1;
    let override = false;
    if (ov !== undefined) {
      index = buildings.findIndex((b) => b.osmId === ov);
      override = true;
    } else {
      let best = Infinity;
      buildings.forEach((b, i) => {
        if (!pointInPolygon(p, b.ring)) return;
        const d = dist(p, centroids[i]);
        if (d < best) { best = d; index = i; }
      });
      if (index < 0) {
        buildings.forEach((_, i) => {
          const d = dist(p, centroids[i]);
          if (d <= NEAREST_MAX_M && d < best) { best = d; index = i; }
        });
      }
    }
    if (index < 0) unmatched.push(lb.id);
    else claims.push({ id: lb.id, index, d: dist(p, centroids[index]), override });
  }
  // One footprint, one building: overrides first, then the nearer centroid.
  claims.sort((a, b) => Number(b.override) - Number(a.override) || a.d - b.d);
  const taken = new Set<number>();
  for (const c of claims) {
    if (taken.has(c.index)) unmatched.push(c.id);
    else { taken.add(c.index); buildings[c.index].buildingId = c.id; }
  }

  const data: CampusData = {
    origin: { lat: ORIGIN.lat, lng: ORIGIN.lng },
    bounds: rect,
    buildings,
    roads,
    areas,
    generatedAt: new Date().toISOString(),
    attribution: ATTRIBUTION,
  };
  return { data, unmatched };
}

/**
 * Gives buildings their `measured` heights, by OSM id. One that wasn't measured keeps the height from its tags. The map stacks all
 * floors of a study building above the ground, also those below it, so it is at least as tall as they need.
 */
export function setHeights(buildings: CampusBuilding[], measured: Record<string, number>, spots: readonly Spot[]): void {
  for (const b of buildings) {
    const floors = new Set(spots.filter((s) => s.kind !== 'bookable-room' && onMap(s.buildingId) === b.buildingId).map((s) => s.floor));
    b.height = Math.max(measured[b.osmId] ?? b.height, Math.round(floors.size * LOWEST_STOREY * 10) / 10);
  }
}

/** Ids of buildings with spots that have no footprint, no alias to a matched one and no listed exemption. */
export function missingFootprints(
  spotBuildingIds: Iterable<string>,
  matched: Iterable<string | undefined>,
  aliases: Record<string, string>,
  allowed: Record<string, string>,
): string[] {
  const found = new Set(matched);
  return [...spotBuildingIds].filter((id) => !found.has(id) && !(id in allowed) && !(id in aliases && found.has(aliases[id])));
}

/** The text to write over `previous`, or null when only the timestamp would change. */
export function nextCampusFile(data: CampusData, previous: string | null): string | null {
  let old: Partial<CampusData> | null = null;
  try {
    old = JSON.parse(previous ?? 'null') as Partial<CampusData> | null;
  } catch {
    // An unreadable file is simply replaced.
  }
  const next = JSON.stringify(data);
  return old && JSON.stringify({ ...old, generatedAt: data.generatedAt }) === next ? null : next;
}

// ---- fetching ----

export interface FetchDeps {
  fetchFn: (url: string, init: RequestInit) => Promise<Response>;
  sleep: (ms: number) => Promise<void>;
  log: (msg: string) => void;
}

/** One query per attempt, rotating mirrors, backing off 5 s, 10 s, 20 s... A bad response counts as a failure. */
export async function fetchOverpass(deps: FetchDeps, query = overpassQuery()): Promise<{ json: unknown; endpoint: string }> {
  let lastError = 'no attempts made';
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const endpoint = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await deps.fetchFn(endpoint, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(150_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`not JSON (${text.slice(0, 60).replace(/\s+/g, ' ')})`);
      }
      const { elements, remark } = json as { elements?: unknown; remark?: unknown };
      if (!Array.isArray(elements) || elements.length === 0) throw new Error('no elements in response');
      if (typeof remark === 'string' && /error|timed out|out of memory/i.test(remark)) throw new Error(`Overpass remark: ${remark.slice(0, 80)}`);
      return { json, endpoint };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      deps.log(`attempt ${attempt + 1}/${MAX_ATTEMPTS} on ${endpoint} failed: ${lastError}`);
      if (attempt < MAX_ATTEMPTS - 1) await deps.sleep(BASE_BACKOFF_MS * 2 ** attempt);
    }
  }
  throw new Error(`All Overpass attempts failed (last: ${lastError}). Existing public/campus.json left untouched.`);
}

async function main(): Promise<void> {
  const { json, endpoint } = await fetchOverpass({
    fetchFn: (url, init) => fetch(url, init),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: (m) => console.error(m),
  });
  const withSpots = new Set(SPOTS.map((s) => s.buildingId));
  const spotBuildings = BUILDINGS.filter((b) => withSpots.has(b.id));
  const { data, unmatched } = buildCampusData(json, spotBuildings, CAMPUS_OVERRIDES, MAP_ALIASES);
  if (data.buildings.length < MIN_BUILDINGS || data.roads.length === 0) {
    throw new Error(`Suspiciously small result (${data.buildings.length} buildings, ${data.roads.length} roads). Not overwriting.`);
  }
  if (!data.areas.some((a) => a.kind === 'campus') || !data.buildings.some((b) => b.buildingId)) {
    throw new Error('Result has no university polygon or no matched spot building. Not overwriting.');
  }
  setHeights(data.buildings, HEIGHTS, SPOTS);
  const matched = data.buildings.filter((b) => b.buildingId).map((b) => `${b.buildingId} -> ${b.osmId}${b.name ? ` (${b.name})` : ''}`);
  const out = fileURLToPath(new URL('../public/campus.json', import.meta.url));
  mkdirSync(new URL('../public/', import.meta.url), { recursive: true });
  const next = nextCampusFile(data, existsSync(out) ? readFileSync(out, 'utf8') : null);
  if (next !== null) {
    const tmp = `${out}.tmp`;
    writeFileSync(tmp, next);
    renameSync(tmp, out);
  }
  console.log(`Fetched via ${endpoint}`);
  console.log(`${next === null ? 'Unchanged:' : 'Wrote'} ${data.buildings.length} buildings, ${data.roads.length} roads, ${data.areas.length} areas in ${out}`);
  console.log(`Matched (${matched.length}):\n  ${matched.join('\n  ')}`);
  console.log(`Unmatched (${unmatched.length}): ${unmatched.join(', ') || 'none'}`);
  console.log(`Not measured: ${data.buildings.filter((b) => !(b.osmId in HEIGHTS)).length}`);
  const missing = missingFootprints(withSpots, data.buildings.map((b) => b.buildingId), MAP_ALIASES, UNMATCHED_OK);
  if (missing.length) console.log(`No footprint or exemption for: ${missing.join(', ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
