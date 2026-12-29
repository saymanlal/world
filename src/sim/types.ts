export const MIN_YEAR = -10000;
export const MAX_YEAR = 2500;
export const SNAPSHOT_INTERVAL = 50;

export type SettlementTier = 'camp' | 'village' | 'town' | 'city' | 'metropolis';

export type InterventionType =
  | 'plague'
  | 'drought'
  | 'meteor'
  | 'early_electricity'
  | 'prophet';

export interface SimIntervention {
  id: string;
  year: number;
  type: InterventionType;
  lat: number;
  lng: number;
  label: string;
  severity: number; // 1..3
}

export interface SpeciesState {
  id: string;
  name: string;
  kind: 'wild' | 'domestic' | 'crop';
  rangeCells: number;
  population: number;
  domesticated: boolean;
  extinct: boolean;
  preferredBiome: number;
}

export interface SettlementState {
  id: number;
  name: string;
  region: string;
  lat: number;
  lng: number;
  row: number;
  col: number;
  foundedYear: number;
  population: number;
  food: number;
  foodCapacity: number;
  tier: SettlementTier;
  cultureId: number;
  languageId: number;
  religionId: number;
  techIds: string[];
  schools: number;
  wealth: number;
  coinage: boolean;
  diseaseYears: number;
  warYears: number;
  droughtYears: number;
  hasPort: boolean;
  hasRail: boolean;
  hasAir: boolean;
  tradePartnerIds: number[];
  history: { year: number; pop: number }[];
}

export interface CultureGroup {
  id: number;
  name: string;
  color: string;
  rootYear: number;
  parentId: number | null;
  extinctYear: number | null;
  syllables: string[];
}

export interface ReligionState {
  id: number;
  name: string;
  color: string;
  foundedYear: number;
  parentId: number | null;
  followers: number;
  tenet: string;
  prophetYear?: number;
}

export interface TradeRoute {
  fromId: number;
  toId: number;
  mode: 'foot' | 'cart' | 'ship' | 'rail' | 'air';
  volume: number;
}

export interface ChronicleEvent {
  id: number;
  year: number;
  kind: 'founding' | 'growth' | 'tech' | 'religion' | 'language' | 'war' | 'disease' | 'climate' | 'species' | 'intervention';
  title: string;
  detail: string;
  lat: number;
  lng: number;
  settlementId?: number;
}

export interface SimStats {
  totalPopulation: number;
  settlementCount: number;
  totalFood: number;
  climateTempOffset: number; // tenths of deg C
  globalTechCount: number;
  activeWars: number;
  activePlagues: number;
  literacyPct: number;
  tradeVolume: number;
}

export interface MacroSnapshot {
  version: number;
  seed: number;
  timelineKey: string;
  year: number;
  rngState: number;
  nextSettlementId: number;
  nextEventId: number;
  interventions: SimIntervention[];
  settlements: SettlementState[];
  species: SpeciesState[];
  languages: CultureGroup[];
  religions: ReligionState[];
  tradeRoutes: TradeRoute[];
  events: ChronicleEvent[];
  stats: SimStats;
}

export interface SimClock {
  year: number;
  /** Fraction of year [0, 1). */
  yearFraction: number;
  /** Seconds of simulated time per real second. */
  speedSecondsPerSec: number;
  playing: boolean;
  reverse: boolean;
}

export type WorkerCommand =
  | { type: 'init'; seed: number; interventions: SimIntervention[]; gridBuffer?: ArrayBuffer }
  | { type: 'jumpToYear'; year: number; baseSnapshot?: MacroSnapshot }
  | { type: 'stepYears'; delta: number }
  | { type: 'setInterventions'; interventions: SimIntervention[]; targetYear: number }
  | { type: 'reset'; seed: number; interventions: SimIntervention[]; targetYear?: number };

export type WorkerEvent =
  | { type: 'ready'; snapshot: MacroSnapshot; landCells: number }
  | { type: 'state'; snapshot: MacroSnapshot }
  | { type: 'snapshot'; snapshot: MacroSnapshot }
  | { type: 'error'; message: string };

export function formatYear(year: number): string {
  const y = Math.round(year);
  if (y < 0) return `${Math.abs(y).toLocaleString()} BCE`;
  if (y === 0) return '1 BCE';
  return `${y.toLocaleString()} CE`;
}

export function buildTimelineKey(seed: number, interventions: SimIntervention[]): string {
  if (interventions.length === 0) return `s${seed}`;
  const sig = interventions
    .slice()
    .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id))
    .map((i) => `${i.year}:${i.type}:${Math.round(i.lat)}:${Math.round(i.lng)}:${i.severity}`)
    .join('|');
  return `s${seed}:${sig}`;
}
