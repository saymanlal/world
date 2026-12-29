export type DataBadge = 'LIVE' | 'REAL MAP' | 'SIMULATED';
export type LayerState = 'loading' | 'active' | 'fallback' | 'error';

export interface LayerStatus {
  id: string;
  label: string;
  badge: DataBadge;
  source: string;
  state: LayerState;
  detail: string;
  updatedAt: string | null; // ISO timestamp or null if not loaded
}

export function formatUpdatedTime(iso: string | null): string {
  if (!iso) return 'Not updated';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not updated';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export type BaseEarthMode =
  | 'google-3d'
  | 'ion-terrain-osm'
  | 'open-satellite';

export interface BaseEarthSelection {
  mode: BaseEarthMode;
  reason: string | null;
  label: string;
  source: string;
}

export function describeBaseEarthMode(mode: BaseEarthMode, reason: string | null): BaseEarthSelection {
  if (mode === 'google-3d') {
    return {
      mode,
      reason,
      label: 'Google Photorealistic 3D Tiles',
      source: 'Google Maps Platform via Cesium ion',
    };
  }
  if (mode === 'ion-terrain-osm') {
    return {
      mode,
      reason,
      label: 'Terrain + Satellite + OSM Buildings (Fallback)',
      source: 'Cesium World Terrain · Ion Imagery · Cesium OSM Buildings',
    };
  }
  return {
    mode,
    reason,
    label: 'Open Satellite Imagery (Fallback)',
    source: 'Esri World Imagery (no Google 3D Tiles / no Cesium ion terrain)',
  };
}
