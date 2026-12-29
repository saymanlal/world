import type maplibregl from 'maplibre-gl';
import type { BloodlineNode } from '../sim/bloodline';
import { buildRouteGeoJsonLines, deriveActiveVehicles, type ActiveVehicle } from '../sim/transport';
import type { MacroSnapshot } from '../sim/types';
import { buildBordersGeoJson, buildSettlementsGeoJson, type MapLayerMode } from './macroGeoJson';

export type { MapLayerMode };

const SRC_SETTLEMENTS = 'sim-settlements';
const SRC_ROUTES = 'sim-trade-routes';
const SRC_LIGHTS = 'sim-city-lights';
const SRC_BLOODLINE = 'sim-bloodline';
const SRC_VEHICLES = 'sim-moving-vehicles';
const SRC_BORDERS = 'sim-borders';

let lastVehicles: ActiveVehicle[] = [];
export function getLastGlobeVehicles(): ActiveVehicle[] {
  return lastVehicles;
}

export function ensureMacroLayers(
  map: maplibregl.Map,
  onSelectSettlement: (id: number, flyToStreet: boolean) => void,
  onSelectVehicle?: (vehicle: ActiveVehicle) => void
): void {
  if (map.getSource(SRC_SETTLEMENTS)) return;
  const empty = { type: 'FeatureCollection' as const, features: [] };

  map.addSource(SRC_BORDERS, { type: 'geojson', data: empty });
  map.addSource(SRC_ROUTES, { type: 'geojson', data: empty });
  map.addSource(SRC_LIGHTS, { type: 'geojson', data: empty });
  map.addSource(SRC_BLOODLINE, { type: 'geojson', data: empty });
  map.addSource(SRC_SETTLEMENTS, { type: 'geojson', data: empty });
  map.addSource(SRC_VEHICLES, { type: 'geojson', data: empty });

  map.addLayer({ id: 'sim-borders-fill', type: 'fill', source: SRC_BORDERS, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.14 } });
  map.addLayer({ id: 'sim-borders-line', type: 'line', source: SRC_BORDERS, paint: { 'line-color': ['get', 'color'], 'line-width': 1.2, 'line-opacity': 0.48 } });

  map.addLayer({
    id: 'sim-trade-lines',
    type: 'line',
    source: SRC_ROUTES,
    paint: {
      'line-color': ['match', ['get', 'mode'], 'plane', '#7ae6ff', 'train', '#f2a65a', 'ship', '#5ca4e6', '#e8d284'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.1, 6, 2.2, 12, 3.0],
      'line-opacity': 0.62,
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
      'circle-opacity': ['*', ['get', 'lit'], 0.28],
      'circle-blur': 0.85,
    },
  });

  map.addLayer({ id: 'sim-bloodline-line', type: 'line', source: SRC_BLOODLINE, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#ffd166', 'line-width': 3, 'line-opacity': 0.9 } });
  map.addLayer({ id: 'sim-bloodline-dots', type: 'circle', source: SRC_BLOODLINE, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#ffd166', 'circle-radius': 5, 'circle-stroke-color': '#0b1930', 'circle-stroke-width': 1.5 } });

  map.addLayer({
    id: 'sim-settlement-dots',
    type: 'circle',
    source: SRC_SETTLEMENTS,
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['get', 'radius'],
      'circle-stroke-color': '#0b1930',
      'circle-stroke-width': 1.5,
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.95, 11, 0.9, 13.5, 0.2],
    },
  });

  map.addLayer({
    id: 'sim-vehicle-dots',
    type: 'circle',
    source: SRC_VEHICLES,
    paint: {
      'circle-color': ['match', ['get', 'mode'], 'plane', '#ffffff', 'train', '#ffb347', 'ship', '#63e2ff', 'car', '#ff7070', '#ffe599'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.6, 6, 5.2, 10, 6.4],
      'circle-stroke-color': '#081321',
      'circle-stroke-width': 1.3,
      'circle-opacity': 0.96,
    },
  });

  map.addLayer({
    id: 'sim-settlement-labels',
    type: 'symbol',
    source: SRC_SETTLEMENTS,
    minzoom: 2.0,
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
      'text-opacity': ['interpolate', ['linear'], ['zoom'], 1, 1, 12.2, 0.9, 14.5, 0.15],
    },
  });

  map.on('click', 'sim-settlement-dots', (ev) => {
    const id = Number(ev.features?.[0]?.properties?.id);
    if (Number.isFinite(id) && id > 0) onSelectSettlement(id, false);
  });
  map.on('click', 'sim-settlement-labels', (ev) => {
    const id = Number(ev.features?.[0]?.properties?.id);
    if (Number.isFinite(id) && id > 0) onSelectSettlement(id, true);
  });
  map.on('click', 'sim-vehicle-dots', (ev) => {
    const vid = Number(ev.features?.[0]?.properties?.id);
    const v = lastVehicles.find((x) => x.id === vid);
    if (v && onSelectVehicle) onSelectVehicle(v);
  });
  for (const lid of ['sim-settlement-dots', 'sim-settlement-labels', 'sim-vehicle-dots']) {
    map.on('mouseenter', lid, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', lid, () => { map.getCanvas().style.cursor = ''; });
  }
}

export function updateMacroLayers(map: maplibregl.Map, snap: MacroSnapshot | null, seed: number, mode: MapLayerMode = 'default'): void {
  if (!snap || !map.isStyleLoaded()) return;
  const sSrc = map.getSource(SRC_SETTLEMENTS) as maplibregl.GeoJSONSource | undefined;
  const lSrc = map.getSource(SRC_LIGHTS) as maplibregl.GeoJSONSource | undefined;
  const rSrc = map.getSource(SRC_ROUTES) as maplibregl.GeoJSONSource | undefined;
  const bSrc = map.getSource(SRC_BORDERS) as maplibregl.GeoJSONSource | undefined;
  if (!sSrc || !lSrc || !rSrc || !bSrc) return;

  const points = buildSettlementsGeoJson(snap, mode);
  sSrc.setData(points);
  lSrc.setData(points);
  const routes = buildRouteGeoJsonLines(snap, seed);
  rSrc.setData({
    type: 'FeatureCollection',
    features: routes.map((rt) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: rt.coords }, properties: { mode: rt.mode } })),
  });
  bSrc.setData(buildBordersGeoJson(snap));

  const showBorders = mode === 'borders' || mode === 'language' || mode === 'default';
  if (map.getLayer('sim-borders-fill')) map.setLayoutProperty('sim-borders-fill', 'visibility', showBorders ? 'visible' : 'none');
  if (map.getLayer('sim-borders-line')) map.setLayoutProperty('sim-borders-line', 'visibility', showBorders ? 'visible' : 'none');
  if (map.getLayer('sim-trade-lines')) map.setPaintProperty('sim-trade-lines', 'line-opacity', mode === 'trade' ? 0.95 : 0.55);
}

export function updateGlobeMotion(map: maplibregl.Map, snap: MacroSnapshot | null, seed: number, visualTime: number): void {
  if (!snap || !map.isStyleLoaded()) return;
  const src = map.getSource(SRC_VEHICLES) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  const vehicles = deriveActiveVehicles(seed, snap, visualTime);
  lastVehicles = vehicles;
  src.setData({
    type: 'FeatureCollection',
    features: vehicles.map((v) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [v.lng, v.lat] },
      properties: { id: v.id, mode: v.mode, phase: v.phase },
    })),
  });
}

export function updateBloodlineLayer(map: maplibregl.Map, nodes: readonly BloodlineNode[]): void {
  if (!map.isStyleLoaded()) return;
  const src = map.getSource(SRC_BLOODLINE) as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  if (nodes.length === 0) { src.setData({ type: 'FeatureCollection', features: [] }); return; }
  src.setData({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'LineString', coordinates: nodes.map((n) => [n.lng, n.lat]) }, properties: {} },
      ...nodes.map((n) => ({ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [n.lng, n.lat] }, properties: { name: n.name, year: n.year, generation: n.generation } })),
    ],
  });
}
