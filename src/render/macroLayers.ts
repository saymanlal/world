import type maplibregl from 'maplibre-gl';
import type { BloodlineNode } from '../sim/bloodline';
import { deriveGlobeCarriers } from '../sim/motion';
import type { MacroSnapshot, SettlementState } from '../sim/types';

const SRC_SETTLEMENTS = 'sim-settlements';
const SRC_ROUTES = 'sim-trade-routes';
const SRC_LIGHTS = 'sim-city-lights';
const SRC_BLOODLINE = 'sim-bloodline';
const SRC_CARRIERS = 'sim-moving-carriers';

function buildSettlementsGeoJson(snap: MacroSnapshot) {
  const langColor = new Map<number, string>();
  for (const l of snap.languages) langColor.set(l.id, l.color);

  return {
    type: 'FeatureCollection' as const,
    features: snap.settlements.map((s) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [s.lng, s.lat] },
      properties: {
        id: s.id,
        name: s.name,
        tier: s.tier,
        population: s.population,
        color: langColor.get(s.languageId) ?? '#63c5da',
        radius:
          s.tier === 'metropolis'
            ? 11
            : s.tier === 'city'
              ? 8
              : s.tier === 'town'
                ? 5.5
                : s.tier === 'village'
                  ? 3.8
                  : 2.8,
        lit: s.techIds.includes('electricity') ? 1 : s.tier === 'city' || s.tier === 'metropolis' ? 0.55 : 0.25,
      },
    })),
  };
}

function buildRoutesGeoJson(snap: MacroSnapshot) {
  const byId = new Map<number, SettlementState>();
  for (const s of snap.settlements) byId.set(s.id, s);

  return {
    type: 'FeatureCollection' as const,
    features: snap.tradeRoutes
      .map((tr) => {
        const a = byId.get(tr.fromId);
        const b = byId.get(tr.toId);
        if (!a || !b) return null;
        return {
          type: 'Feature' as const,
          geometry: {
            type: 'LineString' as const,
            coordinates: [
              [a.lng, a.lat],
              [b.lng, b.lat],
            ],
          },
          properties: {
            mode: tr.mode,
            volume: tr.volume,
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null),
  };
}

export function ensureMacroLayers(
  map: maplibregl.Map,
  onSelectSettlement: (id: number) => void
): void {
  if (map.getSource(SRC_SETTLEMENTS)) return;

  const empty = { type: 'FeatureCollection' as const, features: [] };

  map.addSource(SRC_ROUTES, { type: 'geojson', data: empty });
  map.addSource(SRC_LIGHTS, { type: 'geojson', data: empty });
  map.addSource(SRC_BLOODLINE, { type: 'geojson', data: empty });
  map.addSource(SRC_SETTLEMENTS, { type: 'geojson', data: empty });
  map.addSource(SRC_CARRIERS, { type: 'geojson', data: empty });

  map.addLayer({
    id: 'sim-trade-lines',
    type: 'line',
    source: SRC_ROUTES,
    paint: {
      'line-color': [
        'match',
        ['get', 'mode'],
        'air',
        '#7ae6ff',
        'rail',
        '#f2a65a',
        'ship',
        '#5ca4e6',
        'cart',
        '#e8d284',
        '#c2b280',
      ],
      'line-width': ['interpolate', ['linear'], ['get', 'volume'], 1, 0.8, 50, 2.2, 200, 3.6],
      'line-opacity': 0.58,
      'line-dasharray': [2, 2],
    },
  });

  map.addLayer({
    id: 'sim-territory-glow',
    type: 'circle',
    source: SRC_LIGHTS,
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 14, 5, 28, 10, 44],
      'circle-opacity': ['*', ['get', 'lit'], 0.24],
      'circle-blur': 0.85,
    },
  });

  map.addLayer({
    id: 'sim-bloodline-line',
    type: 'line',
    source: SRC_BLOODLINE,
    filter: ['==', ['geometry-type'], 'LineString'],
    paint: {
      'line-color': '#ffd166',
      'line-width': 3,
      'line-opacity': 0.9,
    },
  });

  map.addLayer({
    id: 'sim-bloodline-dots',
    type: 'circle',
    source: SRC_BLOODLINE,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-color': '#ffd166',
      'circle-radius': 5,
      'circle-stroke-color': '#0b1930',
      'circle-stroke-width': 1.5,
    },
  });

  map.addLayer({
    id: 'sim-settlement-dots',
    type: 'circle',
    source: SRC_SETTLEMENTS,
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['get', 'radius'],
      'circle-stroke-color': '#0b1930',
      'circle-stroke-width': 1.5,
      'circle-opacity': 0.94,
    },
  });

  map.addLayer({
    id: 'sim-carrier-dots',
    type: 'circle',
    source: SRC_CARRIERS,
    paint: {
      'circle-color': [
        'match',
        ['get', 'mode'],
        'air',
        '#ffffff',
        'rail',
        '#ffb347',
        'ship',
        '#7ae6ff',
        'cart',
        '#ffe599',
        '#e8f1f8',
      ],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.2, 6, 4.8, 10, 6.2],
      'circle-stroke-color': '#081321',
      'circle-stroke-width': 1.2,
      'circle-opacity': 0.95,
    },
  });

  map.addLayer({
    id: 'sim-settlement-labels',
    type: 'symbol',
    source: SRC_SETTLEMENTS,
    minzoom: 2.2,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 7, 13],
      'text-offset': [0, 1.15],
      'text-anchor': 'top',
    },
    paint: {
      'text-color': '#f5f8fc',
      'text-halo-color': '#081321',
      'text-halo-width': 1.4,
    },
  });

  map.on('click', 'sim-settlement-dots', (ev) => {
    const feat = ev.features?.[0];
    const id = Number(feat?.properties?.id);
    if (Number.isFinite(id) && id > 0) {
      onSelectSettlement(id);
    }
  });

  map.on('mouseenter', 'sim-settlement-dots', () => {
    map.getCanvas().style.cursor = 'pointer';
  });
  map.on('mouseleave', 'sim-settlement-dots', () => {
    map.getCanvas().style.cursor = '';
  });
}

export function updateMacroLayers(map: maplibregl.Map, snap: MacroSnapshot | null): void {
  if (!snap || !map.isStyleLoaded()) return;
  const sSrc = map.getSource(SRC_SETTLEMENTS) as maplibregl.GeoJSONSource | undefined;
  const lSrc = map.getSource(SRC_LIGHTS) as maplibregl.GeoJSONSource | undefined;
  const rSrc = map.getSource(SRC_ROUTES) as maplibregl.GeoJSONSource | undefined;
  if (!sSrc || !lSrc || !rSrc) return;

  const points = buildSettlementsGeoJson(snap);
  sSrc.setData(points);
  lSrc.setData(points);
  rSrc.setData(buildRoutesGeoJson(snap));
}

export function updateGlobeMotion(
  map: maplibregl.Map,
  snap: MacroSnapshot | null,
  seed: number,
  visualTime: number
): void {
  if (!snap || !map.isStyleLoaded()) return;
  const src = map.getSource(SRC_CARRIERS) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  const carriers = deriveGlobeCarriers(seed, snap, visualTime);
  src.setData({
    type: 'FeatureCollection',
    features: carriers.map((c) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
      properties: { id: c.id, mode: c.mode },
    })),
  });
}

export function updateBloodlineLayer(map: maplibregl.Map, nodes: readonly BloodlineNode[]): void {
  if (!map.isStyleLoaded()) return;
  const src = map.getSource(SRC_BLOODLINE) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  if (nodes.length === 0) {
    src.setData({ type: 'FeatureCollection', features: [] });
    return;
  }
  const features = [
    {
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: nodes.map((n) => [n.lng, n.lat]),
      },
      properties: {},
    },
    ...nodes.map((n) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [n.lng, n.lat] },
      properties: { name: n.name, year: n.year, generation: n.generation },
    })),
  ];
  src.setData({ type: 'FeatureCollection', features });
}
