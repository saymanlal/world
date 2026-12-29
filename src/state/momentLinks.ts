import type { SimIntervention } from '../sim/types';
import type { CameraTarget } from './store';

export interface MomentPayload {
  seed: number;
  year: number;
  camera: CameraTarget;
  interventions: SimIntervention[];
  settlementId: number | null;
  personId: number | null;
}

export function encodeMomentUrl(payload: MomentPayload, baseUrl = window.location.origin + window.location.pathname): string {
  const params = new URLSearchParams();
  params.set('seed', String(payload.seed));
  params.set('y', String(Math.round(payload.year)));
  params.set('lat', payload.camera.lat.toFixed(3));
  params.set('lng', payload.camera.lng.toFixed(3));
  params.set('z', payload.camera.zoom.toFixed(2));
  params.set('p', payload.camera.pitch.toFixed(1));
  params.set('b', payload.camera.bearing.toFixed(1));
  if (payload.settlementId !== null) params.set('s', String(payload.settlementId));
  if (payload.personId !== null) params.set('pid', String(payload.personId));
  if (payload.interventions.length > 0) {
    const compact = payload.interventions.map((i) => ({
      i: i.id,
      y: i.year,
      t: i.type,
      a: Number(i.lat.toFixed(2)),
      o: Number(i.lng.toFixed(2)),
      l: i.label,
      v: i.severity,
    }));
    params.set('iv', btoa(unescape(encodeURIComponent(JSON.stringify(compact)))));
  }
  return `${baseUrl}?${params.toString()}`;
}

export function decodeMomentUrl(search: string): MomentPayload | null {
  const params = new URLSearchParams(search);
  const seedRaw = params.get('seed');
  const yearRaw = params.get('y');
  if (!seedRaw && !yearRaw) return null;

  const seed = Number(seedRaw ?? 42);
  const year = Number(yearRaw ?? -10000);
  if (!Number.isFinite(seed) || !Number.isFinite(year)) return null;

  const num = (k: string, fallback: number) => {
    const v = Number(params.get(k));
    return Number.isFinite(v) ? v : fallback;
  };

  let interventions: SimIntervention[] = [];
  const ivRaw = params.get('iv');
  if (ivRaw) {
    try {
      const parsed = JSON.parse(decodeURIComponent(escape(atob(ivRaw)))) as {
        i: string;
        y: number;
        t: SimIntervention['type'];
        a: number;
        o: number;
        l: string;
        v: number;
      }[];
      if (Array.isArray(parsed)) {
        interventions = parsed.map((x) => ({
          id: String(x.i),
          year: Number(x.y),
          type: x.t,
          lat: Number(x.a),
          lng: Number(x.o),
          label: String(x.l),
          severity: Number(x.v) || 2,
        }));
      }
    } catch {
      interventions = [];
    }
  }

  const sRaw = params.get('s');
  const pRaw = params.get('pid');

  return {
    seed: Math.round(seed),
    year: Math.max(-10000, Math.min(2500, Math.round(year))),
    camera: {
      lat: num('lat', 24),
      lng: num('lng', 28),
      zoom: num('z', 1.75),
      pitch: num('p', 0),
      bearing: num('b', 0),
    },
    interventions,
    settlementId: sRaw && Number.isFinite(Number(sRaw)) ? Number(sRaw) : null,
    personId: pRaw && Number.isFinite(Number(pRaw)) ? Number(pRaw) : null,
  };
}
