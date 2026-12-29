import { createRng, hashSeeds, rangeFloat, rangeInt } from '../sim/prng';
import type { SettlementState } from '../sim/types';

export type BuildingEra = 'stone' | 'bronze' | 'classical' | 'industrial' | 'modern';
export type RoofStyle = 'tent' | 'flat' | 'gable' | 'hip' | 'spire';
export type PlotKind =
  | 'center'
  | 'market'
  | 'temple'
  | 'school'
  | 'home'
  | 'farm'
  | 'port'
  | 'plaza';

export interface RoadSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  kind: 'avenue' | 'street' | 'pier';
}

export interface GroundPlot {
  x: number;
  y: number;
  w: number;
  d: number;
  yaw: number;
  color: number;
  kind: PlotKind;
}

export interface BuildingInstance {
  id: number;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  yaw: number;
  color: number;
  roofColor: number;
  roofStyle: RoofStyle;
  kind: PlotKind;
  isMonument: boolean;
  hasWindowLight: boolean;
  constructionPct: number; // 0.25..1.0; <1 shows scaffolding & rising walls
  windowsRows: number;
  windowsCols: number;
}

export interface CityLayout {
  era: BuildingEra;
  radius: number;
  roads: RoadSegment[];
  plots: GroundPlot[];
  buildings: BuildingInstance[];
  hasPortPier: boolean;
}

export function getSettlementEra(s: SettlementState): BuildingEra {
  if (s.techIds.includes('computing') || s.techIds.includes('spaceflight')) return 'modern';
  if (s.techIds.includes('electricity') || s.techIds.includes('steam')) return 'industrial';
  if (s.techIds.includes('writing') || s.techIds.includes('iron') || s.coinage) return 'classical';
  if (s.techIds.includes('farming') || s.techIds.includes('pottery') || s.techIds.includes('bronze')) {
    return 'bronze';
  }
  return 'stone';
}

function getPalette(s: SettlementState, era: BuildingEra): { wall: number[]; roof: number[]; roofStyle: RoofStyle; ground: number } {
  if (era === 'modern') {
    return {
      wall: [0x7890a4, 0x9ab0c2, 0x5d7284, 0xc3ced6],
      roof: [0x3b4855, 0x4f6172],
      roofStyle: 'flat',
      ground: 0x3b434b,
    };
  }
  if (era === 'industrial') {
    return {
      wall: [0x945d4a, 0xa27e64, 0x7e7a74, 0xb1a697],
      roof: [0x3f434a, 0x5f3c32],
      roofStyle: 'gable',
      ground: 0x4d4942,
    };
  }
  if (era === 'stone') {
    return {
      wall: [0x947652, 0x7f6549, 0xa48966],
      roof: [0x705537, 0x5b442b],
      roofStyle: 'tent',
      ground: 0x5c4f3a,
    };
  }
  const region = s.region.toLowerCase();
  if (region.includes('yellow') || region.includes('yangtze')) {
    return {
      wall: [0xdfd2b8, 0xcfbd9d, 0xbca384],
      roof: [0x4c5866, 0x843b31],
      roofStyle: 'hip',
      ground: 0x5c5a44,
    };
  }
  if (region.includes('nile') || region.includes('fertile') || region.includes('indus')) {
    return {
      wall: [0xd4b27f, 0xc5a676, 0xdec59b],
      roof: [0xa9895b, 0x937449],
      roofStyle: 'flat',
      ground: 0x7a684a,
    };
  }
  return {
    wall: [0xcbc0ad, 0xb0a493, 0x938576],
    roof: [0x824837, 0x5e4438],
    roofStyle: 'gable',
    ground: 0x5a5543,
  };
}

export function generateCityLayout(seed: number, s: SettlementState, maxBuildings = 120): CityLayout {
  const era = getSettlementEra(s);
  const pal = getPalette(s, era);
  const rng = createRng(hashSeeds(seed, s.id, 0x4b1d));

  const target =
    s.tier === 'metropolis' ? 120 : s.tier === 'city' ? 88 : s.tier === 'town' ? 52 : s.tier === 'village' ? 28 : 12;
  const count = Math.min(maxBuildings, target);
  const cityRadius = era === 'modern' ? 190 : era === 'industrial' ? 165 : s.tier === 'camp' ? 70 : 140;

  const plots: GroundPlot[] = [];
  const roads: RoadSegment[] = [];
  const buildings: BuildingInstance[] = [];

  // Base district ground pad (no empty ground)
  plots.push({ x: 0, y: 0, w: cityRadius * 2.1, d: cityRadius * 2.1, yaw: 0, color: pal.ground, kind: 'plaza' });
  // Central square
  plots.push({ x: 0, y: 0, w: 56, d: 56, yaw: 0, color: era === 'modern' ? 0x626b73 : 0x8d7b5f, kind: 'market' });

  // Main cross avenues & ring streets
  const roadColorW = era === 'modern' ? 9 : era === 'industrial' ? 7.5 : 6;
  roads.push({ x1: -cityRadius, y1: 0, x2: cityRadius, y2: 0, width: roadColorW, kind: 'avenue' });
  roads.push({ x1: 0, y1: -cityRadius, x2: 0, y2: cityRadius, width: roadColorW, kind: 'avenue' });
  const ringR = [44, 86, 128];
  for (const r of ringR) {
    if (r >= cityRadius) continue;
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      roads.push({
        x1: Math.cos(a0) * r,
        y1: Math.sin(a0) * r,
        x2: Math.cos(a1) * r,
        y2: Math.sin(a1) * r,
        width: 4.2,
        kind: 'street',
      });
    }
  }

  // Farmland plots on outer belt
  const farmCount = s.techIds.includes('farming') || era !== 'stone' ? 6 : 2;
  for (let i = 0; i < farmCount; i++) {
    const ang = (i / farmCount) * Math.PI * 2 + 0.35;
    const r = cityRadius * 0.88;
    plots.push({
      x: Math.cos(ang) * r,
      y: Math.sin(ang) * r,
      w: 38,
      d: 26,
      yaw: ang,
      color: s.droughtYears > 0 ? 0x8a6f3d : i % 2 === 0 ? 0x5c7f3e : 0x738e42,
      kind: 'farm',
    });
  }

  // Port pier & dockyard if coastal
  const hasPortPier = s.hasPort;
  if (hasPortPier) {
    roads.push({ x1: -cityRadius * 0.45, y1: -cityRadius * 0.65, x2: -cityRadius * 0.45, y2: -cityRadius * 1.12, width: 10, kind: 'pier' });
    plots.push({ x: -cityRadius * 0.45, y: -cityRadius * 0.72, w: 34, d: 20, yaw: 0, color: 0x6f5a41, kind: 'port' });
  }

  const monHeight = era === 'modern' ? 46 : era === 'industrial' ? 23 : era === 'classical' ? 16 : era === 'bronze' ? 10 : 5;
  const pushBuilding = (b: Omit<BuildingInstance, 'id' | 'windowsRows' | 'windowsCols'>) => {
    buildings.push({
      ...b,
      id: buildings.length,
      windowsRows: Math.max(1, Math.min(6, Math.floor(b.height / 4.2))),
      windowsCols: Math.max(1, Math.min(4, Math.floor(b.width / 3.8))),
    });
  };

  // Core landmarks: Center, Temple, Market hall, School
  pushBuilding({
    x: 0, y: 0, width: era === 'modern' ? 22 : 16, depth: era === 'modern' ? 22 : 16,
    height: monHeight, yaw: 0, color: pal.wall[0] ?? 0xc9a978, roofColor: pal.roof[0] ?? 0x594238,
    roofStyle: era === 'classical' || era === 'industrial' ? 'spire' : pal.roofStyle,
    kind: 'center', isMonument: true, hasWindowLight: true, constructionPct: 1,
  });
  pushBuilding({
    x: -24, y: 20, width: 13, depth: 10, height: era === 'stone' ? 4.2 : 9.5, yaw: 0,
    color: 0xe6dcc5, roofColor: 0x7b4531, roofStyle: era === 'modern' ? 'flat' : 'gable',
    kind: 'market', isMonument: false, hasWindowLight: true, constructionPct: 1,
  });
  pushBuilding({
    x: 24, y: 20, width: 12, depth: 12, height: era === 'stone' ? 4.6 : 12.5, yaw: 0,
    color: 0xd9d2c5, roofColor: 0x514941, roofStyle: 'spire',
    kind: 'temple', isMonument: true, hasWindowLight: true, constructionPct: 1,
  });
  if (s.schools > 0 || era !== 'stone') {
    pushBuilding({
      x: 24, y: -22, width: 14, depth: 10, height: era === 'modern' ? 12 : 8, yaw: 0,
      color: 0xb99a79, roofColor: 0x455666, roofStyle: 'hip',
      kind: 'school', isMonument: false, hasWindowLight: true, constructionPct: 1,
    });
  }
  if (hasPortPier) {
    pushBuilding({
      x: -cityRadius * 0.45, y: -cityRadius * 0.72, width: 18, depth: 10, height: 7, yaw: 0,
      color: 0x8b6e4e, roofColor: 0x493d31, roofStyle: 'gable',
      kind: 'port', isMonument: false, hasWindowLight: true, constructionPct: 1,
    });
  }

  // Residential & commercial ring blocks with ~8% active construction sites
  let ring = 1;
  while (buildings.length < count) {
    const r = 34 + ring * 23;
    const perRing = Math.max(7, Math.min(22, 6 + ring * 3));
    for (let i = 0; i < perRing && buildings.length < count; i++) {
      const ang = (i / perRing) * Math.PI * 2 + rangeFloat(rng, -0.07, 0.07);
      const jitter = rangeFloat(rng, -2.5, 2.5);
      const x = Math.cos(ang) * (r + jitter);
      const y = Math.sin(ang) * (r + jitter);
      // Leave clear cross-avenues
      if (Math.abs(x) < 9 || Math.abs(y) < 9) continue;

      const w = era === 'stone' ? rangeFloat(rng, 4.8, 7.2) : rangeFloat(rng, 8.2, 15.0);
      const d = era === 'stone' ? rangeFloat(rng, 4.8, 7.2) : rangeFloat(rng, 8.2, 13.8);
      const h =
        era === 'modern' ? (ring <= 2 ? rangeFloat(rng, 18, 48) : rangeFloat(rng, 8, 22))
        : era === 'industrial' ? rangeFloat(rng, 7, 17)
        : era === 'classical' ? rangeFloat(rng, 5, 11)
        : era === 'bronze' ? rangeFloat(rng, 3.8, 7.5)
        : rangeFloat(rng, 2.6, 4.2);
      const wallIdx = rangeInt(rng, 0, pal.wall.length - 1);
      const roofIdx = rangeInt(rng, 0, pal.roof.length - 1);
      const isUnderBuild = buildings.length > 6 && (buildings.length % 13 === 0);

      pushBuilding({
        x, y, width: w, depth: d, height: h, yaw: -ang,
        color: pal.wall[wallIdx] ?? 0xc9a978,
        roofColor: pal.roof[roofIdx] ?? 0x6e5538,
        roofStyle: pal.roofStyle,
        kind: i % 5 === 0 ? 'market' : 'home',
        isMonument: false,
        hasWindowLight: era !== 'stone' || buildings.length % 2 === 0,
        constructionPct: isUnderBuild ? rangeFloat(rng, 0.35, 0.78) : 1,
      });
    }
    ring++;
  }

  return { era, radius: cityRadius, roads, plots, buildings, hasPortPier };
}

export function pickLodLevel(zoom: number): 0 | 1 | 2 | -1 {
  if (zoom >= 12.2) return 0; // street / human
  if (zoom >= 8.5) return 1;  // city
  if (zoom >= 5.8) return 2;  // region
  return -1;                  // globe
}
