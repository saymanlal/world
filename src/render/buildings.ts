import { createRng, hashSeeds, rangeFloat, rangeInt } from '../sim/prng';
import type { SettlementState } from '../sim/types';

export type BuildingEra = 'stone' | 'bronze' | 'classical' | 'industrial' | 'modern';
export type RoofStyle = 'tent' | 'flat' | 'gable' | 'hip' | 'spire';

export interface BuildingInstance {
  id: number;
  x: number; // local meters east
  y: number; // local meters north
  width: number;
  depth: number;
  height: number;
  yaw: number;
  color: number;
  roofColor: number;
  roofStyle: RoofStyle;
  isMonument: boolean;
  hasWindowLight: boolean;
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

function getPalette(s: SettlementState, era: BuildingEra): { wall: number[]; roof: number[]; roofStyle: RoofStyle } {
  if (era === 'modern') {
    return {
      wall: [0x6e8599, 0x8ea2b3, 0x546778, 0xb8c3cc],
      roof: [0x3d4b58, 0x536372],
      roofStyle: 'flat',
    };
  }
  if (era === 'industrial') {
    return {
      wall: [0x8c5a4a, 0x9b7a62, 0x7a7672, 0xa89f91],
      roof: [0x3e4247, 0x593c33],
      roofStyle: 'gable',
    };
  }
  if (era === 'stone') {
    return {
      wall: [0x8e7250, 0x7a6248, 0x9e8462],
      roof: [0x6e5538, 0x5a452d],
      roofStyle: 'tent',
    };
  }
  const region = s.region.toLowerCase();
  if (region.includes('yellow') || region.includes('yangtze')) {
    return {
      wall: [0xd9ccb2, 0xcab999, 0xb59c7d],
      roof: [0x4c5866, 0x7a3d33],
      roofStyle: 'hip',
    };
  }
  if (region.includes('nile') || region.includes('fertile') || region.includes('indus')) {
    return {
      wall: [0xc9a978, 0xbda073, 0xd4ba8f],
      roof: [0xa6875a, 0x8f7248],
      roofStyle: 'flat',
    };
  }
  if (region.includes('andes') || region.includes('meso')) {
    return {
      wall: [0xb8a38d, 0x9e8b76, 0xc4b097],
      roof: [0x78563c, 0x61442f],
      roofStyle: 'flat',
    };
  }
  return {
    wall: [0xc4b8a5, 0xa99e8f, 0x8d8072],
    roof: [0x7c4636, 0x594238],
    roofStyle: 'gable',
  };
}

export function generateBuildings(seed: number, s: SettlementState, maxCount = 120): BuildingInstance[] {
  const era = getSettlementEra(s);
  const pal = getPalette(s, era);
  const rng = createRng(hashSeeds(seed, s.id, 0x4b1d));

  const target =
    s.tier === 'metropolis'
      ? 120
      : s.tier === 'city'
        ? 85
        : s.tier === 'town'
          ? 48
          : s.tier === 'village'
            ? 24
            : 9;
  const count = Math.min(maxCount, target);
  const list: BuildingInstance[] = [];

  // Central monument / hearth / temple / skyscraper core
  const monHeight =
    era === 'modern'
      ? 48
      : era === 'industrial'
        ? 22
        : era === 'classical'
          ? 16
          : era === 'bronze'
            ? 10
            : 4.5;
  list.push({
    id: 0,
    x: 0,
    y: 0,
    width: era === 'modern' ? 24 : 18,
    depth: era === 'modern' ? 24 : 18,
    height: monHeight,
    yaw: 0,
    color: pal.wall[0] ?? 0xc9a978,
    roofColor: pal.roof[0] ?? 0x594238,
    roofStyle: era === 'classical' || era === 'industrial' ? 'spire' : pal.roofStyle,
    isMonument: true,
    hasWindowLight: true,
  });

  // Concentric rings / street blocks around central plaza
  let placed = 1;
  let ring = 1;
  while (placed < count) {
    const radius = 26 + ring * 22;
    const perRing = Math.max(6, Math.min(20, 6 + ring * 3));
    for (let i = 0; i < perRing && placed < count; i++) {
      const ang = (i / perRing) * 6.2831853 + rangeFloat(rng, -0.1, 0.1);
      const jitter = rangeFloat(rng, -3.5, 3.5);
      const x = Math.cos(ang) * (radius + jitter);
      const y = Math.sin(ang) * (radius + jitter);
      const w = era === 'stone' ? rangeFloat(rng, 4.5, 7) : rangeFloat(rng, 8, 16);
      const d = era === 'stone' ? rangeFloat(rng, 4.5, 7) : rangeFloat(rng, 8, 15);
      const baseH =
        era === 'modern'
          ? ring <= 2
            ? rangeFloat(rng, 20, 56)
            : rangeFloat(rng, 8, 22)
          : era === 'industrial'
            ? rangeFloat(rng, 7, 17)
            : era === 'classical'
              ? rangeFloat(rng, 5, 11)
              : era === 'bronze'
                ? rangeFloat(rng, 3.5, 7.5)
                : rangeFloat(rng, 2.4, 4.2);

      const wallIdx = rangeInt(rng, 0, pal.wall.length - 1);
      const roofIdx = rangeInt(rng, 0, pal.roof.length - 1);

      list.push({
        id: placed,
        x,
        y,
        width: w,
        depth: d,
        height: baseH,
        yaw: -ang,
        color: pal.wall[wallIdx] ?? 0xc9a978,
        roofColor: pal.roof[roofIdx] ?? 0x6e5538,
        roofStyle: pal.roofStyle,
        isMonument: false,
        hasWindowLight: era !== 'stone' || placed % 2 === 0,
      });
      placed++;
    }
    ring++;
  }

  return list;
}

export function pickLodLevel(zoom: number): 0 | 1 | 2 | -1 {
  if (zoom >= 13.0) return 0;
  if (zoom >= 10.2) return 1;
  if (zoom >= 7.2) return 2;
  return -1;
}
