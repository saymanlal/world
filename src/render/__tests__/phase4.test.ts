import { describe, expect, it } from 'vitest';
import { generateBuildings, getSettlementEra, pickLodLevel } from '../buildings';
import { ChunkStreamer } from '../chunkStreamer';
import type { SettlementState } from '../../sim/types';

function makeSettlement(id: number, lat: number, lng: number, techs: string[]): SettlementState {
  return {
    id,
    name: `City${id}`,
    region: 'Fertile Crescent',
    lat,
    lng,
    row: 28,
    col: 112,
    foundedYear: -9000,
    population: 12000,
    food: 15000,
    foodCapacity: 18000,
    tier: 'city',
    cultureId: 1,
    languageId: 1,
    religionId: 1,
    techIds: techs,
    schools: 1,
    wealth: 20,
    coinage: techs.includes('coinage'),
    diseaseYears: 0,
    warYears: 0,
    droughtYears: 0,
    hasPort: false,
    hasRail: false,
    hasAir: false,
    tradePartnerIds: [],
    history: [],
  };
}

describe('Phase 4: Procedural buildings, LOD, chunk streaming', () => {
  it('generates identical buildings deterministically and respects era', () => {
    const stone = makeSettlement(1, 33, 44, ['fire']);
    const modern = makeSettlement(1, 33, 44, ['fire', 'electricity', 'computing']);
    expect(getSettlementEra(stone)).toBe('stone');
    expect(getSettlementEra(modern)).toBe('modern');

    const a = generateBuildings(42, stone, 40);
    const b = generateBuildings(42, stone, 40);
    expect(a).toEqual(b);

    const m = generateBuildings(42, modern, 40);
    expect(m[0]!.height).toBeGreaterThan(a[0]!.height);
  });

  it('selects proper LOD levels by zoom', () => {
    expect(pickLodLevel(2)).toBe(-1);
    expect(pickLodLevel(8)).toBe(2);
    expect(pickLodLevel(11)).toBe(1);
    expect(pickLodLevel(14)).toBe(0);
  });

  it('streams nearest chunks first, caps work per frame, unloads far ones', () => {
    const streamer = new ChunkStreamer(3, 2, 10);
    const list = [
      makeSettlement(1, 30, 30, ['fire']),
      makeSettlement(2, 30.5, 30.2, ['fire']),
      makeSettlement(3, 31, 31, ['fire']),
      makeSettlement(4, 32, 32, ['fire']),
      makeSettlement(5, -20, -60, ['fire']),
    ];

    const u1 = streamer.update(30, 30, 11, list, 0.05);
    expect(u1.toLoad.length).toBe(2); // capped at maxLoadPerFrame
    expect(u1.toLoad[0]!.id).toBe(1); // nearest first
    expect(u1.toLoad[1]!.id).toBe(2);

    const u2 = streamer.update(30, 30, 11, list, 0.2);
    expect(u2.toLoad.length).toBe(1);
    expect(u2.toLoad[0]!.id).toBe(3);
    expect(streamer.getActiveCount()).toBe(3);

    // Zoom out unloads all
    const u3 = streamer.update(30, 30, 3, list, 0.05);
    expect(u3.toUnload.length).toBe(3);
    expect(streamer.getActiveCount()).toBe(0);
  });
});
