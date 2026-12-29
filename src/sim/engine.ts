import { mix32, hashSeeds } from './prng';
import type { GeoGrid } from './geoGrid';
import {
  buildTimelineKey,
  MAX_YEAR,
  MIN_YEAR,
  SNAPSHOT_INTERVAL,
  type MacroSnapshot,
  type SimIntervention,
  type SimStats,
} from './types';

export const SIM_VERSION = 1;

export type YearStepHook = (state: MacroSnapshot, grid: GeoGrid) => void;

let activeStepHook: YearStepHook | null = null;
let activeInitHook: ((state: MacroSnapshot, grid: GeoGrid) => void) | null = null;

export function registerSimHooks(
  initHook: (state: MacroSnapshot, grid: GeoGrid) => void,
  stepHook: YearStepHook
): void {
  activeInitHook = initHook;
  activeStepHook = stepHook;
}

export function clampYear(year: number): number {
  const y = Math.round(year);
  if (y < MIN_YEAR) return MIN_YEAR;
  if (y > MAX_YEAR) return MAX_YEAR;
  return y;
}

export function cloneSnapshot(s: MacroSnapshot): MacroSnapshot {
  return {
    version: s.version,
    seed: s.seed,
    timelineKey: s.timelineKey,
    year: s.year,
    rngState: s.rngState,
    nextSettlementId: s.nextSettlementId,
    nextEventId: s.nextEventId,
    interventions: s.interventions.map((i) => ({ ...i })),
    settlements: s.settlements.map((st) => ({
      ...st,
      techIds: st.techIds.slice(),
      tradePartnerIds: st.tradePartnerIds.slice(),
      history: st.history.map((h) => ({ ...h })),
    })),
    species: s.species.map((sp) => ({ ...sp })),
    languages: s.languages.map((l) => ({ ...l, syllables: l.syllables.slice() })),
    religions: s.religions.map((r) => ({ ...r })),
    tradeRoutes: s.tradeRoutes.map((tr) => ({ ...tr })),
    events: s.events.map((ev) => ({ ...ev })),
    stats: { ...s.stats },
  };
}

export function emptyStats(): SimStats {
  return {
    totalPopulation: 0,
    settlementCount: 0,
    totalFood: 0,
    climateTempOffset: 0,
    globalTechCount: 0,
    activeWars: 0,
    activePlagues: 0,
    literacyPct: 0,
    tradeVolume: 0,
  };
}

export function createInitialState(
  seed: number,
  grid: GeoGrid,
  interventions: SimIntervention[] = []
): MacroSnapshot {
  const sortedInterventions = interventions
    .slice()
    .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  const timelineKey = buildTimelineKey(seed, sortedInterventions);
  const state: MacroSnapshot = {
    version: SIM_VERSION,
    seed: seed >>> 0,
    timelineKey,
    year: MIN_YEAR,
    rngState: hashSeeds(seed, MIN_YEAR, 0x517cc1b7),
    nextSettlementId: 1,
    nextEventId: 1,
    interventions: sortedInterventions,
    settlements: [],
    species: [],
    languages: [],
    religions: [],
    tradeRoutes: [],
    events: [],
    stats: emptyStats(),
  };

  if (activeInitHook) {
    activeInitHook(state, grid);
  } else {
    state.stats.totalPopulation = 500;
  }

  return state;
}

export function stepOneYear(state: MacroSnapshot, grid: GeoGrid): void {
  if (state.year >= MAX_YEAR) return;
  state.year += 1;
  // Deterministic yearly RNG advance
  state.rngState = mix32(state.rngState ^ state.year);

  if (activeStepHook) {
    activeStepHook(state, grid);
  } else {
    const delta = (state.rngState % 7) - 2;
    state.stats.totalPopulation = Math.max(100, state.stats.totalPopulation + delta);
  }
}

export function simulateToYear(
  fromState: MacroSnapshot,
  targetYear: number,
  grid: GeoGrid,
  onSnapshot?: (snap: MacroSnapshot) => void
): MacroSnapshot {
  const target = clampYear(targetYear);
  const s = cloneSnapshot(fromState);
  while (s.year < target) {
    stepOneYear(s, grid);
    if (onSnapshot && s.year % SNAPSHOT_INTERVAL === 0) {
      onSnapshot(cloneSnapshot(s));
    }
  }
  return s;
}

export function parseYearInput(raw: string): number | null {
  const trimmed = raw.trim().toUpperCase().replace(/,/g, '');
  if (!trimmed) return null;
  const bceMatch = /^(\d+)\s*(BCE|BC)$/.exec(trimmed);
  if (bceMatch && bceMatch[1]) {
    return clampYear(-parseInt(bceMatch[1], 10));
  }
  const ceMatch = /^(\d+)\s*(CE|AD)$/.exec(trimmed);
  if (ceMatch && ceMatch[1]) {
    return clampYear(parseInt(ceMatch[1], 10));
  }
  const numMatch = /^-?\d+$/.exec(trimmed);
  if (numMatch) {
    return clampYear(parseInt(trimmed, 10));
  }
  return null;
}

export function isSnapshotYear(year: number): boolean {
  return year % SNAPSHOT_INTERVAL === 0;
}
