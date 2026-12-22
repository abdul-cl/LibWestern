import type { Building } from '@/lib/types';

type Named = Pick<Building, 'name' | 'shortName'>;

/** What people call a building: its short name when it has one, else its official name. */
export function displayName(building: Named): string {
  return building.shortName ?? building.name;
}

/** A spot's name inside a building the reader already knows: "Weldon Study Room 245C" reads "Study Room 245C". */
export function nameWithin(spotName: string, building: Named): string {
  const own = building.shortName;
  if (!own || spotName.slice(0, own.length).toLowerCase() !== own.toLowerCase()) return spotName;
  if (!/^\s/.test(spotName.slice(own.length))) return spotName;
  const rest = spotName.slice(own.length).trim();
  return rest === '' ? spotName : rest;
}
