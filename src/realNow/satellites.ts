import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
} from 'satellite.js';
import type { TleRecord } from './liveFeeds';

export interface SatellitePosition {
  name: string;
  lat: number;
  lon: number;
  altKm: number;
}

/** Propagates real CelesTrak TLE orbital elements to geodetic lat/lon/alt in the browser. */
export function propagateSatellites(
  tles: readonly TleRecord[],
  when: Date
): SatellitePosition[] {
  const gmst = gstime(when);
  const out: SatellitePosition[] = [];

  for (const t of tles) {
    try {
      const satrec = twoline2satrec(t.line1, t.line2);
      const pv = propagate(satrec, when);
      if (!pv || !pv.position || typeof pv.position === 'boolean') continue;
      const geo = eciToGeodetic(pv.position, gmst);
      const lat = degreesLat(geo.latitude);
      const lon = degreesLong(geo.longitude);
      const altKm = geo.height;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(altKm)) continue;
      out.push({ name: t.name, lat, lon, altKm });
    } catch {
      // Skip malformed TLE entry
    }
  }
  return out;
}
