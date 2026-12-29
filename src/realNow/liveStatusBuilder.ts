import type { LayerStatus } from './layerStatus';
import type { LiveEarthquake, LiveFeedResult, LiveFlight, LiveWeather, TleRecord } from './liveFeeds';
import type { OsmRoadPolyline } from './streetLife';

export function buildLiveLayerStatuses(params: {
  flRes: LiveFeedResult<LiveFlight[]>;
  eqRes: LiveFeedResult<LiveEarthquake[]>;
  wxRes: LiveFeedResult<LiveWeather>;
  satRes: LiveFeedResult<TleRecord[]>;
  roadRes: { ok: boolean; roads: OsmRoadPolyline[]; error: string | null; fetchedAt: string | null };
}): Record<string, LayerStatus> {
  const { flRes, eqRes, wxRes, satRes, roadRes } = params;
  return {
    flights: flRes.ok && flRes.data
      ? { id: 'flights', label: `Flights (${flRes.data.length})`, badge: 'LIVE', source: flRes.source, state: 'active', detail: 'Interpolated between 25s updates', updatedAt: flRes.fetchedAt }
      : { id: 'flights', label: 'Flights', badge: 'LIVE', source: flRes.source, state: 'error', detail: flRes.error ?? 'Unavailable', updatedAt: null },
    quakes: eqRes.ok && eqRes.data
      ? { id: 'quakes', label: `Earthquakes (${eqRes.data.length})`, badge: 'LIVE', source: eqRes.source, state: 'active', detail: 'Past 24h USGS GeoJSON feed', updatedAt: eqRes.fetchedAt }
      : { id: 'quakes', label: 'Earthquakes', badge: 'LIVE', source: eqRes.source, state: 'error', detail: eqRes.error ?? 'Unavailable', updatedAt: null },
    weather: wxRes.ok && wxRes.data
      ? { id: 'weather', label: `Weather (${wxRes.data.cloudCoverPct}% cloud)`, badge: 'LIVE', source: wxRes.source, state: 'active', detail: `${wxRes.data.temperatureC}°C · ${wxRes.data.windSpeedKmh} km/h`, updatedAt: wxRes.fetchedAt }
      : { id: 'weather', label: 'Weather & Clouds', badge: 'LIVE', source: wxRes.source, state: 'error', detail: wxRes.error ?? 'Unavailable', updatedAt: null },
    sats: satRes.ok && satRes.data
      ? { id: 'sats', label: `Satellites (${satRes.data.length})`, badge: 'LIVE', source: satRes.source, state: 'active', detail: 'SGP4 orbital positions computed in browser', updatedAt: satRes.fetchedAt }
      : { id: 'sats', label: 'Satellites', badge: 'LIVE', source: satRes.source, state: 'error', detail: satRes.error ?? 'Unavailable', updatedAt: null },
    street: roadRes.ok
      ? { id: 'street', label: `Street Life (${Math.min(32, roadRes.roads.length * 2)} agents)`, badge: 'SIMULATED', source: 'OpenStreetMap roads (Overpass API) + anonymous sim agents', state: roadRes.roads.length > 0 ? 'active' : 'fallback', detail: roadRes.roads.length > 0 ? 'Anonymous simulated agents (never real people).' : 'No OSM roads found near camera.', updatedAt: roadRes.fetchedAt }
      : { id: 'street', label: 'Street Life', badge: 'SIMULATED', source: 'OpenStreetMap Overpass API', state: 'error', detail: roadRes.error ?? 'Unavailable', updatedAt: null },
  };
}
