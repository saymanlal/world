// Pure reader/sampler for the bundled coarse Earth geography grid.
// Zero transcendental Math calls (deterministic across all browsers).

export const GRID_WIDTH = 180;
export const GRID_HEIGHT = 90;
export const GRID_RES_DEG = 2;
export const BYTES_PER_CELL = 4;

export const FLAG_LAND = 1;
export const FLAG_RIVER = 2;
export const FLAG_COASTAL = 4;
export const FLAG_FRESHWATER = 8;

export type BiomeId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export const BIOME_NAMES: readonly string[] = [
  'Ocean',
  'Ice',
  'Tundra',
  'Boreal',
  'Temperate',
  'Grassland',
  'Desert',
  'Savanna',
  'Tropical',
  'Mountain',
];

export interface GeoGrid {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface GeoCell {
  index: number;
  row: number;
  col: number;
  lat: number;
  lng: number;
  isLand: boolean;
  hasRiver: boolean;
  isCoastal: boolean;
  biome: BiomeId;
  elevationM: number;
  fertility: number;
}

export function parseGeoGrid(buffer: ArrayBuffer | Uint8Array): GeoGrid {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const expected = GRID_WIDTH * GRID_HEIGHT * BYTES_PER_CELL;
  if (bytes.byteLength !== expected) {
    throw new Error(`Invalid world grid size: got ${bytes.byteLength}, expected ${expected}`);
  }
  return { width: GRID_WIDTH, height: GRID_HEIGHT, data: bytes };
}

export function clampLat(lat: number): number {
  if (lat > 89) return 89;
  if (lat < -89) return -89;
  return lat;
}

export function wrapLng(lng: number): number {
  let x = lng;
  while (x < -180) x += 360;
  while (x >= 180) x -= 360;
  return x;
}

export function latLngToRowCol(lat: number, lng: number): { row: number; col: number } {
  const cLat = clampLat(lat);
  const cLng = wrapLng(lng);
  let row = Math.floor((90 - cLat) / GRID_RES_DEG);
  let col = Math.floor((cLng + 180) / GRID_RES_DEG);
  if (row < 0) row = 0;
  if (row >= GRID_HEIGHT) row = GRID_HEIGHT - 1;
  if (col < 0) col = 0;
  if (col >= GRID_WIDTH) col = GRID_WIDTH - 1;
  return { row, col };
}

export function cellLatLng(row: number, col: number): { lat: number; lng: number } {
  return {
    lat: 89 - row * GRID_RES_DEG,
    lng: -179 + col * GRID_RES_DEG,
  };
}

export function readCell(grid: GeoGrid, row: number, col: number): GeoCell {
  const r = Math.max(0, Math.min(grid.height - 1, row | 0));
  const c = ((col | 0) % grid.width + grid.width) % grid.width;
  const index = r * grid.width + c;
  const off = index * BYTES_PER_CELL;
  const flags = grid.data[off] ?? 0;
  const biome = Math.min(9, grid.data[off + 1] ?? 0) as BiomeId;
  const elevRaw = grid.data[off + 2] ?? 0;
  const fertility = grid.data[off + 3] ?? 0;
  const { lat, lng } = cellLatLng(r, c);
  return {
    index,
    row: r,
    col: c,
    lat,
    lng,
    isLand: (flags & FLAG_LAND) !== 0,
    hasRiver: (flags & FLAG_RIVER) !== 0,
    isCoastal: (flags & FLAG_COASTAL) !== 0,
    biome,
    elevationM: elevRaw * 20,
    fertility,
  };
}

export function sampleGeo(grid: GeoGrid, lat: number, lng: number): GeoCell {
  const { row, col } = latLngToRowCol(lat, lng);
  return readCell(grid, row, col);
}

export function distSqDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = lat2 - lat1;
  let dLng = lng2 - lng1;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;
  // Rough equirectangular scaling without Math.cos (linear triangle approx of latitude)
  const avgAbsLat = (Math.abs(lat1) + Math.abs(lat2)) * 0.5;
  const scale = Math.max(0.2, 1 - avgAbsLat / 105);
  const dx = dLng * scale;
  return dx * dx + dLat * dLat;
}

export function createSyntheticGeoGrid(): GeoGrid {
  const data = new Uint8Array(GRID_WIDTH * GRID_HEIGHT * BYTES_PER_CELL);
  for (let row = 0; row < GRID_HEIGHT; row++) {
    const lat = 89 - row * GRID_RES_DEG;
    for (let col = 0; col < GRID_WIDTH; col++) {
      const lng = -179 + col * GRID_RES_DEG;
      const off = (row * GRID_WIDTH + col) * BYTES_PER_CELL;
      const land = lat > -60 && lat < 70 && ((lng > -120 && lng < -50) || (lng > -10 && lng < 140));
      if (land) {
        const river = Math.abs(lng - 32) < 3 || Math.abs(lng - 44) < 3;
        data[off] = FLAG_LAND | (river ? FLAG_RIVER | FLAG_FRESHWATER : 0);
        data[off + 1] = Math.abs(lat) < 20 ? 7 : 4;
        data[off + 2] = 15;
        data[off + 3] = river ? 210 : 140;
      }
    }
  }
  return { width: GRID_WIDTH, height: GRID_HEIGHT, data };
}

export async function loadGeoGrid(url = '/world-grid.bin'): Promise<GeoGrid> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch geo grid: ${res.status}`);
  return parseGeoGrid(await res.arrayBuffer());
}
