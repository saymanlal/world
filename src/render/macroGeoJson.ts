import type { MacroSnapshot } from '../sim/types';

export type MapLayerMode =
  | 'default'
  | 'population'
  | 'disease'
  | 'climate'
  | 'religion'
  | 'language'
  | 'trade'
  | 'borders';

function colorForLayerMode(
  s: MacroSnapshot['settlements'][number],
  mode: MapLayerMode,
  langColor: Map<number, string>,
  relColor: Map<number, string>
): string {
  switch (mode) {
    case 'population':
      return s.population > 100000 ? '#ff6b6b' : s.population > 10000 ? '#ffd166' : s.population > 1000 ? '#4ecdc4' : '#7aa2f7';
    case 'disease':
      return s.diseaseYears > 0 ? '#a6e22e' : s.droughtYears > 0 ? '#f4a261' : '#355070';
    case 'climate':
      return Math.abs(s.lat) > 52 ? '#a8dadc' : Math.abs(s.lat) < 22 ? '#e76f51' : '#70c1b3';
    case 'religion':
      return relColor.get(s.religionId) ?? '#c98be8';
    case 'trade':
      return s.tradePartnerIds.length > 3 ? '#ffd166' : s.tradePartnerIds.length > 0 ? '#5ca4e6' : '#52657a';
    default:
      return langColor.get(s.languageId) ?? '#63c5da';
  }
}

export function buildSettlementsGeoJson(snap: MacroSnapshot, mode: MapLayerMode) {
  const langColor = new Map<number, string>();
  for (const l of snap.languages) langColor.set(l.id, l.color);
  const relColor = new Map<number, string>();
  for (const r of snap.religions) relColor.set(r.id, r.color);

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
        color: colorForLayerMode(s, mode, langColor, relColor),
        radius:
          s.tier === 'metropolis' ? 11 : s.tier === 'city' ? 8 : s.tier === 'town' ? 5.5 : s.tier === 'village' ? 3.8 : 2.8,
        lit: s.techIds.includes('electricity') ? 1 : s.tier === 'city' || s.tier === 'metropolis' ? 0.6 : 0.3,
      },
    })),
  };
}

export function buildBordersGeoJson(snap: MacroSnapshot) {
  const langColor = new Map<number, string>();
  for (const l of snap.languages) langColor.set(l.id, l.color);
  return {
    type: 'FeatureCollection' as const,
    features: snap.settlements.map((s) => {
      const r = s.tier === 'metropolis' ? 2.4 : s.tier === 'city' ? 1.8 : 1.1;
      const ring: [number, number][] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ring.push([s.lng + Math.cos(a) * r, s.lat + Math.sin(a) * r * 0.78]);
      }
      return {
        type: 'Feature' as const,
        geometry: { type: 'Polygon' as const, coordinates: [ring] },
        properties: { color: langColor.get(s.languageId) ?? '#63c5da' },
      };
    }),
  };
}
