import { describe, expect, it } from 'vitest';
import {
  activityForHour,
  deriveAnimalAtTime,
  derivePersonAtTime,
  deriveSeasonWeather,
} from '../people';
import type { SettlementState } from '../../sim/types';

const sampleSettlement: SettlementState = {
  id: 1,
  name: 'Uruki',
  region: 'Fertile Crescent',
  lat: 33.4,
  lng: 43.8,
  row: 28,
  col: 111,
  foundedYear: -10000,
  population: 450,
  food: 700,
  foodCapacity: 800,
  tier: 'village',
  cultureId: 1,
  languageId: 1,
  religionId: 1,
  techIds: ['fire', 'stone_tools'],
  schools: 0,
  wealth: 8,
  coinage: false,
  diseaseYears: 0,
  warYears: 0,
  droughtYears: 0,
  hasPort: false,
  hasRail: false,
  hasAir: false,
  tradePartnerIds: [],
  history: [],
};

describe('Phase 5: Deterministic micro people, routines, animals', () => {
  it('same person at same time always has exact same position and state', () => {
    const a = derivePersonAtTime(42, sampleSettlement, undefined, undefined, 7, -9500, 0.35123);
    const b = derivePersonAtTime(42, sampleSettlement, undefined, undefined, 7, -9500, 0.35123);
    expect(a).toEqual(b);
  });

  it('daily routine shifts activity and position across hours', () => {
    const actNight = activityForHour(2, sampleSettlement, 1);
    const actWork = activityForHour(9, sampleSettlement, 1);
    const actEve = activityForHour(18, sampleSettlement, 1);
    expect(actNight).toBe('sleep');
    expect(actWork).toBe('work');
    expect(actEve).not.toBe('sleep');
  });

  it('never assigns modern jobs to stone-age people', () => {
    for (let id = 1; id <= 30; id++) {
      const p = derivePersonAtTime(42, sampleSettlement, undefined, undefined, id, -9800, 0.4);
      expect(p.era).toBe('stone');
      expect(['Software Dev', 'Merchant', 'Pilot', 'Rail Clerk', 'Engineer']).not.toContain(p.job);
    }
  });

  it('animals and seasonal weather are deterministic', () => {
    const a1 = deriveAnimalAtTime(42, sampleSettlement, 3, -9500, 0.2);
    const a2 = deriveAnimalAtTime(42, sampleSettlement, 3, -9500, 0.2);
    expect(a1).toEqual(a2);
    expect(deriveSeasonWeather(50, 1200, 0.05)).toBe(deriveSeasonWeather(50, 1200, 0.05));
  });
});
