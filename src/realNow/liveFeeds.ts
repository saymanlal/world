export interface LiveFlight {
  hex: string;
  callsign: string;
  lat: number;
  lon: number;
  altFt: number;
  trackDeg: number;
  gsKnots: number;
  category: string;
}

export interface LiveEarthquake {
  id: string;
  mag: number;
  place: string;
  lat: number;
  lon: number;
  depthKm: number;
  timeMs: number;
  url: string;
}

export interface LiveWeather {
  lat: number;
  lon: number;
  temperatureC: number;
  cloudCoverPct: number;
  windSpeedKmh: number;
  weatherCode: number;
  observedAt: string;
}

export interface TleRecord {
  name: string;
  line1: string;
  line2: string;
}

export interface LiveFeedResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
  fetchedAt: string | null;
  source: string;
}

const CELESTRAK_CACHE_KEY = 'terra_live_celestrak_stations_v1';
const CELESTRAK_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours per CelesTrak usage policy

export async function fetchFlightsNear(lat: number, lon: number, distNm = 80): Promise<LiveFeedResult<LiveFlight[]>> {
  const source = 'adsb.lol via /api/flights (ODbL 1.0)';
  try {
    const res = await fetch(`/api/flights?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&dist=${Math.round(distNm)}`);
    const json = (await res.json()) as { flights?: LiveFlight[]; fetchedAt?: string; error?: string };
    if (!res.ok) {
      return { ok: false, data: null, error: json.error ?? `HTTP ${res.status}`, fetchedAt: null, source };
    }
    return {
      ok: true,
      data: json.flights ?? [],
      error: null,
      fetchedAt: json.fetchedAt ?? new Date().toISOString(),
      source,
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `Flight proxy unreachable (${err instanceof Error ? err.message : 'offline or local Vite without /api'})`,
      fetchedAt: null,
      source,
    };
  }
}

export async function fetchEarthquakes(): Promise<LiveFeedResult<LiveEarthquake[]>> {
  const source = 'USGS Earthquake Hazards Program (all_day.geojson)';
  try {
    const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
    if (!res.ok) return { ok: false, data: null, error: `USGS HTTP ${res.status}`, fetchedAt: null, source };
    const json = (await res.json()) as {
      metadata?: { generated?: number };
      features?: {
        id: string;
        properties?: { mag?: number; place?: string; time?: number; url?: string };
        geometry?: { coordinates?: [number, number, number] };
      }[];
    };
    const data: LiveEarthquake[] = (json.features ?? [])
      .map((f) => ({
        id: f.id,
        mag: Number(f.properties?.mag ?? 0),
        place: String(f.properties?.place ?? 'Unknown'),
        lon: Number(f.geometry?.coordinates?.[0] ?? 0),
        lat: Number(f.geometry?.coordinates?.[1] ?? 0),
        depthKm: Number(f.geometry?.coordinates?.[2] ?? 0),
        timeMs: Number(f.properties?.time ?? Date.now()),
        url: String(f.properties?.url ?? ''),
      }))
      .slice(0, 180);
    return {
      ok: true,
      data,
      error: null,
      fetchedAt: new Date(json.metadata?.generated ?? Date.now()).toISOString(),
      source,
    };
  } catch (err) {
    return { ok: false, data: null, error: err instanceof Error ? err.message : 'Network error', fetchedAt: null, source };
  }
}

export async function fetchWeather(lat: number, lon: number): Promise<LiveFeedResult<LiveWeather>> {
  const source = 'Open-Meteo Forecast API';
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,cloud_cover,wind_speed_10m,weather_code&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return { ok: false, data: null, error: `Open-Meteo HTTP ${res.status}`, fetchedAt: null, source };
    const json = (await res.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        weather_code?: number;
      };
    };
    if (!json.current) return { ok: false, data: null, error: 'Missing current weather field', fetchedAt: null, source };
    const nowIso = new Date().toISOString();
    return {
      ok: true,
      data: {
        lat,
        lon,
        temperatureC: Number(json.current.temperature_2m ?? 0),
        cloudCoverPct: Number(json.current.cloud_cover ?? 0),
        windSpeedKmh: Number(json.current.wind_speed_10m ?? 0),
        weatherCode: Number(json.current.weather_code ?? 0),
        observedAt: String(json.current.time ?? nowIso),
      },
      error: null,
      fetchedAt: nowIso,
      source,
    };
  } catch (err) {
    return { ok: false, data: null, error: err instanceof Error ? err.message : 'Network error', fetchedAt: null, source };
  }
}

export function parseTleText(raw: string): TleRecord[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: TleRecord[] = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    const l1 = lines[i + 1]!;
    const l2 = lines[i + 2]!;
    if (l1.startsWith('1 ') && l2.startsWith('2 ')) {
      out.push({ name: lines[i]!, line1: l1, line2: l2 });
      i += 2;
    }
  }
  return out;
}

export async function fetchSatelliteTles(): Promise<LiveFeedResult<TleRecord[]>> {
  const source = 'CelesTrak GP Stations (2h cached)';
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(CELESTRAK_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { at: number; fetchedAt: string; tles: TleRecord[] };
        if (Date.now() - parsed.at < CELESTRAK_TTL_MS && parsed.tles.length > 0) {
          return { ok: true, data: parsed.tles, error: null, fetchedAt: parsed.fetchedAt, source };
        }
      }
    }
  } catch {
    // Ignore cache read error
  }

  try {
    const res = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle');
    if (!res.ok) return { ok: false, data: null, error: `CelesTrak HTTP ${res.status}`, fetchedAt: null, source };
    const text = await res.text();
    const tles = parseTleText(text).slice(0, 24);
    const fetchedAt = new Date().toISOString();
    try {
      if (typeof localStorage !== 'undefined' && tles.length > 0) {
        localStorage.setItem(CELESTRAK_CACHE_KEY, JSON.stringify({ at: Date.now(), fetchedAt, tles }));
      }
    } catch {
      // Ignore quota errors
    }
    return { ok: true, data: tles, error: null, fetchedAt, source };
  } catch (err) {
    return { ok: false, data: null, error: err instanceof Error ? err.message : 'CORS or network error', fetchedAt: null, source };
  }
}

/** Dead-reckoning interpolation between flight polling updates (keeps planes gliding smoothly). */
export function interpolateFlight(f: LiveFlight, elapsedSec: number): { lat: number; lon: number } {
  const speedMs = Math.max(0, f.gsKnots) * 0.514444;
  const distM = speedMs * Math.max(0, Math.min(35, elapsedSec));
  const rad = (f.trackDeg * Math.PI) / 180;
  const dLat = (Math.cos(rad) * distM) / 111_320;
  const dLon = (Math.sin(rad) * distM) / (111_320 * Math.max(0.2, Math.cos((f.lat * Math.PI) / 180)));
  return { lat: f.lat + dLat, lon: f.lon + dLon };
}
