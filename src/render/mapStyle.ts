import type { StyleSpecification } from 'maplibre-gl';

export const OPENFREEMAP_TILEJSON = 'https://tiles.openfreemap.org/planet';
export const AWS_TERRAIN_TILES =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const PRESENT_DAY_LAYER_IDS = [
  'present-day-roads-minor',
  'present-day-roads-major',
  'present-day-buildings',
  'present-day-place-labels',
] as const;

export const REQUIRED_ATTRIBUTION =
  '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors · Terrain: AWS / Tilezen';

export function buildTerraStyle(presentDay = false): StyleSpecification {
  const presentVis = presentDay ? 'visible' : 'none';

  return {
    version: 8,
    name: 'Terra Live Natural Earth',
    projection: { type: 'globe' },
    sky: {
      'sky-color': '#0b1930',
      'sky-horizon-blend': 0.35,
      'horizon-color': '#2b587d',
      'horizon-fog-blend': 0.55,
      'fog-color': '#10243a',
      'fog-ground-blend': 0.4,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.65, 10, 0.25],
    },
    sources: {
      openmaptiles: {
        type: 'vector',
        url: OPENFREEMAP_TILEJSON,
        attribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> ' +
          '<a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> ' +
          '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>',
      },
      terrain: {
        type: 'raster-dem',
        tiles: [AWS_TERRAIN_TILES],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
        attribution:
          'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">AWS / Tilezen</a>',
      },
    },
    terrain: {
      source: 'terrain',
      exaggeration: 1.35,
    },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: {
          'background-color': '#2f5e3e',
        },
      },
      {
        id: 'landcover-wood',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'wood'],
        paint: {
          'fill-color': '#234a31',
          'fill-opacity': 0.72,
        },
      },
      {
        id: 'landcover-grass',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'grass'],
        paint: {
          'fill-color': '#497344',
          'fill-opacity': 0.55,
        },
      },
      {
        id: 'landcover-sand',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'sand'],
        paint: {
          'fill-color': '#b89f6d',
          'fill-opacity': 0.75,
        },
      },
      {
        id: 'landcover-wetland',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'wetland'],
        paint: {
          'fill-color': '#356058',
          'fill-opacity': 0.65,
        },
      },
      {
        id: 'landcover-ice',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'ice'],
        paint: {
          'fill-color': '#d8e4ec',
          'fill-opacity': 0.9,
        },
      },
      {
        id: 'landuse-park',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: {
          'fill-color': '#2f5d3a',
          'fill-opacity': 0.35,
        },
      },
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'terrain',
        paint: {
          'hillshade-exaggeration': 0.48,
          'hillshade-shadow-color': '#14201c',
          'hillshade-highlight-color': '#efe8d5',
          'hillshade-accent-color': '#2d3f35',
          'hillshade-illumination-direction': 315,
        },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'fill-color': '#0f3654',
          'fill-opacity': 1,
        },
      },
      {
        id: 'waterway-rivers',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        minzoom: 4,
        filter: ['in', ['get', 'class'], ['literal', ['river', 'canal', 'stream']]],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#256791',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            0.5,
            8,
            1.6,
            12,
            3.4,
            15,
            6.5,
          ],
          'line-opacity': 0.85,
        },
      },
      // Present-day comparison layers (hidden by default)
      {
        id: 'present-day-roads-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 11,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'street']]],
        layout: { visibility: presentVis },
        paint: {
          'line-color': '#c7cdd4',
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 16, 2.2],
          'line-opacity': 0.65,
        },
      },
      {
        id: 'present-day-roads-major',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 5,
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']],
        ],
        layout: { visibility: presentVis },
        paint: {
          'line-color': '#e8c47a',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 12, 2.0, 16, 4.0],
          'line-opacity': 0.8,
        },
      },
      {
        id: 'present-day-buildings',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        layout: { visibility: presentVis },
        paint: {
          'fill-extrusion-color': '#b8c3ce',
          'fill-extrusion-height': [
            'coalesce',
            ['get', 'render_height'],
            ['get', 'height'],
            8,
          ],
          'fill-extrusion-base': [
            'coalesce',
            ['get', 'render_min_height'],
            ['get', 'min_height'],
            0,
          ],
          'fill-extrusion-opacity': 0.82,
        },
      },
      {
        id: 'present-day-place-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 3,
        filter: ['in', ['get', 'class'], ['literal', ['continent', 'country', 'city', 'town']]],
        layout: {
          visibility: presentVis,
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 10, 15],
        },
        paint: {
          'text-color': '#f1f5f9',
          'text-halo-color': '#0b1930',
          'text-halo-width': 1.4,
        },
      },
    ],
  };
}
