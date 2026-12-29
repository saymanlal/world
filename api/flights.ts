// Vercel Serverless Function proxy for adsb.lol v2 point API.
// Browsers cannot call api.adsb.lol directly (CORS).
// Caches responses >= 20s to protect the 500 req/day keyless IP limit.
// License / Attribution: adsb.lol data is licensed under ODbL 1.0.

interface CacheEntry {
  at: number;
  status: number;
  body: string;
}

const CACHE_TTL_MS = 20_000;
const MIN_RADIUS_NM = 10;
const MAX_RADIUS_NM = 250;
const cache = new Map<string, CacheEntry>();

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export default async function handler(req: { query?: Record<string, string | string[] | undefined> }, res: {
  setHeader: (k: string, v: string) => void;
  status: (code: number) => { json: (body: unknown) => void; send: (body: string) => void };
}) {
  const q = req.query ?? {};
  const latRaw = Number(Array.isArray(q.lat) ? q.lat[0] : q.lat);
  const lonRaw = Number(Array.isArray(q.lon) ? q.lon[0] : q.lon);
  const distRaw = Number(Array.isArray(q.dist) ? q.dist[0] : q.dist);

  if (!Number.isFinite(latRaw) || !Number.isFinite(lonRaw)) {
    res.status(400).json({ error: 'Invalid lat/lon query parameters' });
    return;
  }

  const lat = clamp(latRaw, -90, 90);
  const lon = clamp(lonRaw, -180, 180);
  const dist = Math.round(clamp(Number.isFinite(distRaw) ? distRaw : 80, MIN_RADIUS_NM, MAX_RADIUS_NM));

  // Bucket coordinates to 0.2 deg so nearby pans share cache entries
  const keyLat = (Math.round(lat * 5) / 5).toFixed(1);
  const keyLon = (Math.round(lon * 5) / 5).toFixed(1);
  const cacheKey = `${keyLat}:${keyLon}:${dist}`;

  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.at < CACHE_TTL_MS) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=30');
    res.setHeader('X-Cache', 'HIT');
    res.status(cached.status).send(cached.body);
    return;
  }

  const url = `https://api.adsb.lol/v2/point/${keyLat}/${keyLon}/${dist}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'TerraLive/1.0 (https://github.com/saymanlal/world)',
  };
  const apiKey = typeof process !== 'undefined' ? process.env?.ADSB_LOL_API_KEY : undefined;
  if (apiKey) headers['x-api-key'] = apiKey;

  try {
    const upstream = await fetch(url, { headers });
    if (upstream.status === 429) {
      const retryAfter = upstream.headers.get('retry-after') ?? 'unknown';
      res.setHeader('Retry-After', retryAfter);
      res.status(429).json({
        error: `adsb.lol daily rate limit reached (429). Retry-After: ${retryAfter}`,
        attribution: 'adsb.lol (ODbL 1.0)',
      });
      return;
    }
    if (!upstream.ok) {
      res.status(upstream.status).json({
        error: `adsb.lol upstream error HTTP ${upstream.status}`,
        attribution: 'adsb.lol (ODbL 1.0)',
      });
      return;
    }

    const raw = (await upstream.json()) as { ac?: Record<string, unknown>[]; now?: number };
    const flights = (raw.ac ?? [])
      .filter((a) => typeof a.lat === 'number' && typeof a.lon === 'number')
      .slice(0, 200)
      .map((a) => ({
        hex: String(a.hex ?? ''),
        callsign: String(a.flight ?? a.r ?? a.hex ?? 'UNKNOWN').trim(),
        lat: Number(a.lat),
        lon: Number(a.lon),
        altFt: typeof a.alt_baro === 'number' ? a.alt_baro : typeof a.alt_geom === 'number' ? a.alt_geom : 0,
        trackDeg: typeof a.track === 'number' ? a.track : 0,
        gsKnots: typeof a.gs === 'number' ? a.gs : 0,
        category: String(a.category ?? ''),
      }));

    const payload = JSON.stringify({
      flights,
      fetchedAt: new Date(now).toISOString(),
      center: { lat: Number(keyLat), lon: Number(keyLon), distNm: dist },
      attribution: 'adsb.lol (ODbL 1.0)',
    });

    cache.set(cacheKey, { at: now, status: 200, body: payload });
    if (cache.size > 40) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=30');
    res.setHeader('X-Cache', 'MISS');
    res.status(200).send(payload);
  } catch (err) {
    res.status(502).json({
      error: `Failed to reach adsb.lol: ${err instanceof Error ? err.message : 'network error'}`,
      attribution: 'adsb.lol (ODbL 1.0)',
    });
  }
}
