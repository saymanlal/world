import { describe, expect, it } from 'vitest';
import {
  ALL_INTENTS,
  deriveConversation,
  deriveThought,
  FORBIDDEN_TERMS_BY_ERA,
} from '../grammar';
import { derivePersonAtTime } from '../people';
import type { SettlementState } from '../../sim/types';

function makeSet(techs: string[], coinage = false, schools = 0): SettlementState {
  return {
    id: 1,
    name: 'Uruki',
    region: 'Fertile Crescent',
    lat: 33.4,
    lng: 43.8,
    row: 28,
    col: 111,
    foundedYear: -10000,
    population: 1200,
    food: 1400,
    foodCapacity: 1600,
    tier: 'town',
    cultureId: 1,
    languageId: 1,
    religionId: 1,
    techIds: techs,
    schools,
    wealth: 15,
    coinage,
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

describe('Phase 6: Grammar thoughts, conversations, era safety', () => {
  it('contains at least 60 distinct intents', () => {
    const uniqueIds = new Set(ALL_INTENTS.map((i) => i.id));
    expect(uniqueIds.size).toBeGreaterThanOrEqual(60);
  });

  it('never violates era vocabulary constraints (stone age never mentions money)', () => {
    const stone = makeSet(['fire', 'stone_tools']);
    const seen = new Set<string>();
    for (let id = 1; id <= 80; id++) {
      const p = derivePersonAtTime(42, stone, undefined, undefined, id, -9500, 0.3 + id * 0.001);
      const t = deriveThought(42, p, stone, -9500, 0.3 + id * 0.001);
      seen.add(t);
      const lower = t.toLowerCase();
      for (const bad of FORBIDDEN_TERMS_BY_ERA.stone) {
        expect(new RegExp(`\\b${bad}\\b`, 'i').test(lower)).toBe(false);
      }
    }
    // Check variety / low repetition
    expect(seen.size).toBeGreaterThan(20);
  });

  it('generates deterministic turn-based conversations with replies', () => {
    const classical = makeSet(['fire', 'farming', 'writing', 'iron'], true, 2);
    const a = derivePersonAtTime(77, classical, undefined, undefined, 1, -200, 0.42);
    const b = derivePersonAtTime(77, classical, undefined, undefined, 2, -200, 0.42);
    const conv1 = deriveConversation(77, a, b, classical, -200, 0.42);
    const conv2 = deriveConversation(77, a, b, classical, -200, 0.42);
    expect(conv1).toEqual(conv2);
    expect(conv1.length).toBe(4);
    expect(conv1[1]!.intentId).toBe(`${conv1[0]!.intentId}_reply`);
    expect(conv1[3]!.intentId).toBe(`${conv1[2]!.intentId}_reply`);
  });
});
