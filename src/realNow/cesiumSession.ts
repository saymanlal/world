import type * as CesiumType from 'cesium';
import { describeBaseEarthMode, type BaseEarthMode, type LayerStatus } from './layerStatus';

export interface CesiumEarthSession {
  mode: BaseEarthMode;
  layers: LayerStatus[];
  googleTileset: CesiumType.Cesium3DTileset | null;
  osmBuildings: CesiumType.Cesium3DTileset | null;
  usesGoogleGeocoder: boolean;
  banner: string | null;
}

// Page-load singleton cache: Google Photorealistic 3D Tiles is created AT MOST ONCE
// per page load to preserve the monthly Cesium ion root-request quota.
let cachedGoogleTilesetPromise: Promise<CesiumType.Cesium3DTileset> | null = null;
let cachedGoogleFailedReason: string | null = null;
let cachedOsmBuildingsPromise: Promise<CesiumType.Cesium3DTileset> | null = null;

function formatErr(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return String(err || 'Unknown network or token error');
}

export function readCesiumToken(): string {
  const token = import.meta.env.VITE_CESIUM_TOKEN;
  return typeof token === 'string' ? token.trim() : '';
}

export async function getOrCreateGoogleTileset(
  Cesium: typeof CesiumType
): Promise<CesiumType.Cesium3DTileset> {
  if (cachedGoogleFailedReason) {
    throw new Error(cachedGoogleFailedReason);
  }
  if (!cachedGoogleTilesetPromise) {
    cachedGoogleTilesetPromise = Cesium.createGooglePhotorealistic3DTileset({
      onlyUsingWithGoogleGeocoder: true,
    }).catch((err: unknown) => {
      cachedGoogleFailedReason = formatErr(err);
      cachedGoogleTilesetPromise = null;
      throw err;
    });
  }
  return cachedGoogleTilesetPromise;
}

export async function getOrCreateOsmBuildings(
  Cesium: typeof CesiumType
): Promise<CesiumType.Cesium3DTileset> {
  if (!cachedOsmBuildingsPromise) {
    cachedOsmBuildingsPromise = Cesium.createOsmBuildingsAsync().catch((err: unknown) => {
      cachedOsmBuildingsPromise = null;
      throw err;
    });
  }
  return cachedOsmBuildingsPromise;
}

export async function attachRealEarthLayers(
  Cesium: typeof CesiumType,
  viewer: CesiumType.Viewer,
  token: string
): Promise<CesiumEarthSession> {
  const nowIso = new Date().toISOString();

  // Case 1: No VITE_CESIUM_TOKEN configured -> honest open satellite fallback
  if (!token) {
    const info = describeBaseEarthMode(
      'open-satellite',
      'VITE_CESIUM_TOKEN is not set. Add a domain-restricted free Cesium ion token to enable Google Photorealistic 3D Tiles, World Terrain, and OSM Buildings.'
    );
    const satProvider = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
      'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
    );
    viewer.imageryLayers.removeAll();
    viewer.imageryLayers.addImageryProvider(satProvider);
    viewer.scene.globe.show = true;
    viewer.scene.globe.enableLighting = true;

    return {
      mode: info.mode,
      googleTileset: null,
      osmBuildings: null,
      usesGoogleGeocoder: false,
      banner: info.reason,
      layers: [
        {
          id: 'earth-base',
          label: info.label,
          badge: 'REAL MAP',
          source: 'Esri World Imagery (ArcGIS)',
          state: 'fallback',
          detail: 'Satellite imagery only (no 3D mesh, no Cesium ion token configured).',
          updatedAt: nowIso,
        },
        {
          id: 'google-3d',
          label: 'Google Photorealistic 3D Tiles',
          badge: 'REAL MAP',
          source: 'Google Maps Platform via Cesium ion',
          state: 'error',
          detail: 'Unavailable: VITE_CESIUM_TOKEN is missing.',
          updatedAt: null,
        },
      ],
    };
  }

  // Token is present — configure Cesium ion once
  Cesium.Ion.defaultAccessToken = token;

  // Case 2: Try Google Photorealistic 3D Tiles (reused singleton per page load)
  try {
    const tileset = await getOrCreateGoogleTileset(Cesium);
    if (!viewer.scene.primitives.contains(tileset)) {
      viewer.scene.primitives.add(tileset);
    }
    viewer.scene.globe.show = false;
    const info = describeBaseEarthMode('google-3d', null);
    return {
      mode: info.mode,
      googleTileset: tileset,
      osmBuildings: null,
      usesGoogleGeocoder: true,
      banner: null,
      layers: [
        {
          id: 'google-3d',
          label: info.label,
          badge: 'REAL MAP',
          source: info.source,
          state: 'active',
          detail: 'Cached singleton tileset reused across mode switches.',
          updatedAt: nowIso,
        },
        {
          id: 'sun-shadows',
          label: 'Real Sun & Shadows',
          badge: 'REAL MAP',
          source: 'Solar ephemeris (Cesium JulianDate.now)',
          state: 'active',
          detail: 'Follows current UTC sun angle.',
          updatedAt: nowIso,
        },
      ],
    };
  } catch (googleErr) {
    // Case 3: Quota exhausted, invalid token, or no coverage -> fall back explicitly
    const reason = `Google Photorealistic 3D Tiles unavailable (${formatErr(googleErr)}). Showing fallback: Cesium World Terrain, satellite imagery, and OpenStreetMap 3D buildings.`;
    let terrainLoaded = false;
    let osmBuildings: CesiumType.Cesium3DTileset | null = null;
    let imagerySource = 'Cesium ion Satellite Imagery';

    viewer.scene.globe.show = true;
    viewer.scene.globe.enableLighting = true;

    try {
      viewer.scene.setTerrain(Cesium.Terrain.fromWorldTerrain());
      terrainLoaded = true;
    } catch {
      // Fall back to ellipsoid terrain with satellite imagery
    }

    try {
      const sat = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
      );
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(sat);
      imagerySource = 'Esri World Imagery';
    } catch {
      imagerySource = 'Default Cesium imagery';
    }

    try {
      osmBuildings = await getOrCreateOsmBuildings(Cesium);
      if (!viewer.scene.primitives.contains(osmBuildings)) {
        viewer.scene.primitives.add(osmBuildings);
      }
    } catch {
      osmBuildings = null;
    }

    const mode: BaseEarthMode = terrainLoaded || osmBuildings ? 'ion-terrain-osm' : 'open-satellite';
    const info = describeBaseEarthMode(mode, reason);
    return {
      mode,
      googleTileset: null,
      osmBuildings,
      usesGoogleGeocoder: false,
      banner: reason,
      layers: [
        {
          id: 'earth-base',
          label: info.label,
          badge: 'REAL MAP',
          source: `${imagerySource}${terrainLoaded ? ' · Cesium World Terrain' : ''}${osmBuildings ? ' · OSM Buildings' : ''}`,
          state: 'fallback',
          detail: reason,
          updatedAt: nowIso,
        },
        {
          id: 'google-3d',
          label: 'Google Photorealistic 3D Tiles',
          badge: 'REAL MAP',
          source: 'Google Maps Platform via Cesium ion',
          state: 'error',
          detail: formatErr(googleErr),
          updatedAt: null,
        },
      ],
    };
  }
}
