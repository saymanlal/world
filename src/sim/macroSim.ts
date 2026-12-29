import { createRng, hashSeeds, rangeInt } from './prng';
import { readCell, sampleGeo, type GeoGrid } from './geoGrid';
import { STARTING_REGIONS } from './naming';
import { createInitialSpecies, stepSpecies } from './species';
import { applyYearInterventions } from './interventions';
import { MAX_SETTLEMENTS, shouldAttemptMigration, tierForPopulation, tryMigrate } from './migration';
import { registerSimHooks } from './engine';
import type { MacroSnapshot, SettlementState } from './types';

export const MAX_CHRONICLE_EVENTS = 260;

export type CultureStepHook = (state: MacroSnapshot, grid: GeoGrid) => void;
let cultureHook: CultureStepHook | null = null;
let techCapacityBonusFn: ((s: SettlementState) => number) | null = null;

export function registerCultureHook(
  hook: CultureStepHook,
  capBonus: (s: SettlementState) => number
): void {
  cultureHook = hook;
  techCapacityBonusFn = capBonus;
}

/** Deterministic integer-wave climate offset in tenths of deg C (no Math.sin). */
export function computeClimateOffset(year: number): number {
  const phase = ((year + 10000) % 2400);
  const tri = phase < 1200 ? phase / 600 - 1 : 3 - phase / 600;
  const iceMelt = year < -6000 ? Math.floor((year + 10000) / 1000) - 4 : 0;
  const industrial = year > 1850 ? Math.min(22, Math.floor((year - 1850) / 12)) : 0;
  return Math.round(tri * 6) + iceMelt + industrial;
}

function findNearestLandCell(grid: GeoGrid, lat: number, lng: number) {
  const c = sampleGeo(grid, lat, lng);
  if (c.isLand) return c;
  for (let rad = 1; rad <= 4; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const cand = readCell(grid, c.row + dr, c.col + dc);
        if (cand.isLand) return cand;
      }
    }
  }
  return c;
}

export function computeCapacity(s: SettlementState, grid: GeoGrid, climateOffset: number): number {
  const cell = readCell(grid, s.row, s.col);
  const baseFert = Math.max(25, cell.fertility);
  const waterBonus = (cell.hasRiver ? 2.4 : 1) * (cell.isCoastal ? 1.35 : 1);
  const techMult = techCapacityBonusFn ? techCapacityBonusFn(s) : 1 + Math.floor(s.techIds.length * 0.8);
  const climatePenalty = s.droughtYears > 0 ? 0.55 : climateOffset < -3 ? 0.85 : 1;
  return Math.max(60, Math.floor(baseFert * 4.5 * waterBonus * techMult * climatePenalty));
}

export function trimEvents(state: MacroSnapshot): void {
  if (state.events.length > MAX_CHRONICLE_EVENTS) {
    const keepStart = state.events.slice(0, 60);
    const keepEnd = state.events.slice(state.events.length - (MAX_CHRONICLE_EVENTS - 60));
    state.events = keepStart.concat(keepEnd);
  }
}

export function initMacroWorld(state: MacroSnapshot, grid: GeoGrid): void {
  state.species = createInitialSpecies();
  state.languages = [];
  state.religions = [];
  state.settlements = [];
  state.tradeRoutes = [];
  state.events = [];

  STARTING_REGIONS.forEach((reg, idx) => {
    const id = idx + 1;
    const cell = findNearestLandCell(grid, reg.lat, reg.lng);
    const sRng = createRng(hashSeeds(state.seed, id, 0x91e1));
    const pop = rangeInt(sRng, 26, 48);

    state.languages.push({
      id,
      name: reg.languageName,
      color: reg.color,
      rootYear: state.year,
      parentId: null,
      extinctYear: null,
      syllables: reg.syllables.slice(),
    });

    state.religions.push({
      id,
      name: reg.religionName,
      color: reg.color,
      foundedYear: state.year,
      parentId: null,
      followers: pop,
      tenet: reg.tenet,
    });

    const settlement: SettlementState = {
      id: state.nextSettlementId++,
      name: reg.firstCity,
      region: reg.region,
      lat: cell.lat,
      lng: cell.lng,
      row: cell.row,
      col: cell.col,
      foundedYear: state.year,
      population: pop,
      food: pop * 3,
      foodCapacity: 120,
      tier: tierForPopulation(pop),
      cultureId: id,
      languageId: id,
      religionId: id,
      techIds: ['fire', 'stone_tools'],
      schools: 0,
      wealth: 5,
      coinage: false,
      diseaseYears: 0,
      warYears: 0,
      droughtYears: 0,
      hasPort: cell.isCoastal,
      hasRail: false,
      hasAir: false,
      tradePartnerIds: [],
      history: [{ year: state.year, pop }],
    };
    state.settlements.push(settlement);

    state.events.push({
      id: state.nextEventId++,
      year: state.year,
      kind: 'founding',
      title: `${settlement.name} camp formed`,
      detail: `Foragers gather in the ${reg.region}.`,
      lat: settlement.lat,
      lng: settlement.lng,
      settlementId: settlement.id,
    });
  });

  recomputeStats(state);
}

export function recomputeStats(state: MacroSnapshot): void {
  let totalPop = 0;
  let totalFood = 0;
  let wars = 0;
  let plagues = 0;
  const globalTech = new Set<string>();
  let litWeighted = 0;
  const relFollowers = new Map<number, number>();

  for (const s of state.settlements) {
    totalPop += s.population;
    totalFood += s.food;
    if (s.warYears > 0) wars++;
    if (s.diseaseYears > 0) plagues++;
    for (const t of s.techIds) globalTech.add(t);
    const hasWriting = s.techIds.includes('writing');
    const hasPrint = s.techIds.includes('printing');
    const hasComp = s.techIds.includes('computing');
    const litRate = hasComp ? 92 : hasPrint ? 48 : hasWriting ? Math.min(28, 6 + s.schools * 4) : 0;
    litWeighted += s.population * litRate;
    relFollowers.set(s.religionId, (relFollowers.get(s.religionId) ?? 0) + s.population);
  }

  for (const r of state.religions) {
    r.followers = relFollowers.get(r.id) ?? 0;
  }

  let tradeVolume = 0;
  for (const tr of state.tradeRoutes) tradeVolume += tr.volume;

  state.stats.totalPopulation = totalPop;
  state.stats.settlementCount = state.settlements.length;
  state.stats.totalFood = totalFood;
  state.stats.globalTechCount = globalTech.size;
  state.stats.activeWars = wars;
  state.stats.activePlagues = plagues;
  state.stats.literacyPct = totalPop > 0 ? Math.round(litWeighted / totalPop) : 0;
  state.stats.tradeVolume = tradeVolume;
}

export function stepMacroYear(state: MacroSnapshot, grid: GeoGrid): void {
  const climate = computeClimateOffset(state.year);
  state.stats.climateTempOffset = climate;

  applyYearInterventions(state);

  const snapshotCount = state.settlements.length;
  for (let i = 0; i < snapshotCount; i++) {
    const s = state.settlements[i]!;
    const cap = computeCapacity(s, grid, climate);
    s.foodCapacity = cap;

    const prod = Math.floor(cap * (s.droughtYears > 0 ? 0.55 : 0.98));
    s.food = Math.max(0, Math.min(cap * 2, s.food + prod - s.population));

    const prevTier = s.tier;
    if (s.diseaseYears > 0) {
      s.population = Math.max(15, Math.floor(s.population * 0.93));
      s.diseaseYears--;
    } else if (s.warYears > 0) {
      s.population = Math.max(15, Math.floor(s.population * 0.96));
      s.warYears--;
    } else if (s.population < cap) {
      const roomPct = Math.floor(((cap - s.population) * 100) / Math.max(1, cap));
      const growthPerThousand = Math.max(1, Math.min(18, Math.floor(roomPct / 6)));
      const gain = Math.max(1, Math.floor((s.population * growthPerThousand) / 1000));
      s.population = Math.min(cap * 2, s.population + gain);
    } else if (s.population > cap + Math.floor(cap * 0.15)) {
      const drop = Math.max(1, Math.floor((s.population - cap) / 30));
      s.population = Math.max(15, s.population - drop);
    }

    if (s.droughtYears > 0) s.droughtYears--;
    if (s.population > 30_000_000) s.population = 30_000_000;

    s.tier = tierForPopulation(s.population);
    if (s.tier !== prevTier && (s.tier === 'city' || s.tier === 'metropolis')) {
      state.events.push({
        id: state.nextEventId++,
        year: state.year,
        kind: 'growth',
        title: `${s.name} becomes a ${s.tier}`,
        detail: `Population reaches ${s.population.toLocaleString()}.`,
        lat: s.lat,
        lng: s.lng,
        settlementId: s.id,
      });
    }

    if (
      s.population >= Math.floor(cap * 0.72) &&
      s.population > 60 &&
      state.settlements.length < MAX_SETTLEMENTS &&
      shouldAttemptMigration(state.rngState, s.id, state.year)
    ) {
      tryMigrate(state, s, grid, hashSeeds(state.rngState, s.id, state.year));
    }

    if (state.year % 50 === 0) {
      s.history.push({ year: state.year, pop: s.population });
      if (s.history.length > 40) s.history.shift();
    }
  }

  if (cultureHook) cultureHook(state, grid);

  recomputeStats(state);
  stepSpecies(state);
  trimEvents(state);
}

registerSimHooks(initMacroWorld, stepMacroYear);
