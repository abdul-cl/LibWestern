// Campus map data shapes (public/campus.json). Pure declarations; import nothing.

/** Metres: x = east, z = south (north is -z). */
export type XZ = [number, number];

export interface CampusBuilding {
  osmId: string;
  name?: string;
  ring: XZ[];
  holes?: XZ[][];
  height: number;
  levels: number;
  campus: boolean;
  buildingId?: string;
}

export interface CampusRoad {
  kind: 'major' | 'minor' | 'path';
  width: number;
  line: XZ[];
}

export interface CampusArea {
  kind: 'grass' | 'pitch' | 'water' | 'campus';
  ring: XZ[];
}

export interface CampusData {
  origin: { lat: number; lng: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  buildings: CampusBuilding[];
  roads: CampusRoad[];
  areas: CampusArea[];
  generatedAt: string;
  attribution: string;
}
