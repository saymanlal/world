import { createRng, hashSeeds, rangeInt } from './prng';
import { readCell, type GeoGrid } from './geoGrid';
import { generateSettlementName } from './naming';
import type { MacroSnapshot, SettlementState, SettlementTier } from './types';

export const MAX_SETTLEMENTS = 120;

export function tierForPopulation(pop: number): SettlementTier {
  if (pop >= 50000) return 'metropolis';
  if (pop >= 5000) return 'city';
  if (pop >= 800) return 'town';
  if (pop >= 80) return 'village';
  return 'camp';
}

export function tryMigrate(
  state: MacroSnapshot,
  parent: SettlementState,
  grid: GeoGrid,
  rngState: number
): void {
  if (state.settlements.length >= MAX_SETTLEMENTS) return;
  const rng = createRng(rngState);
  let bestCell = null;
  let bestScore = -1;

  for (let tries = 0; tries < 10; tries++) {
    const dr = rangeInt(rng, -5, 5);
    const dc = rangeInt(rng, -6, 6);
    if (dr === 0 && dc === 0) continue;
    const cand = readCell(grid, parent.row + dr, parent.col + dc);
    if (!cand.isLand || cand.biome === 1 || cand.fertility < 45) continue;

    let tooClose = false;
    for (const s of state.settlements) {
      const rr = Math.abs(s.row - cand.row);
      const cc = Math.min(Math.abs(s.col - cand.col), grid.width - Math.abs(s.col - cand.col));
      if (rr + cc < 4) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    const score = cand.fertility + (cand.hasRiver ? 60 : 0) + (cand.isCoastal ? 25 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestCell = cand;
    }
  }

  if (!bestCell) return;
  const migrants = Math.max(20, Math.floor(parent.population * 0.14));
  parent.population -= migrants;
  const lang = state.languages.find((l) => l.id === parent.languageId);
  const newId = state.nextSettlementId++;
  const name = generateSettlementName(state.seed, newId, lang?.syllables ?? ['ka', 'ra', 'no']);

  const child: SettlementState = {
    id: newId,
    name,
    region: parent.region,
    lat: bestCell.lat,
    lng: bestCell.lng,
    row: bestCell.row,
    col: bestCell.col,
    foundedYear: state.year,
    population: migrants,
    food: migrants * 2,
    foodCapacity: 150,
    tier: tierForPopulation(migrants),
    cultureId: parent.cultureId,
    languageId: parent.languageId,
    religionId: parent.religionId,
    techIds: parent.techIds.slice(),
    schools: 0,
    wealth: Math.max(3, Math.floor(parent.wealth * 0.3)),
    coinage: parent.coinage,
    diseaseYears: 0,
    warYears: 0,
    droughtYears: 0,
    hasPort: bestCell.isCoastal,
    hasRail: false,
    hasAir: false,
    tradePartnerIds: [],
    history: [{ year: state.year, pop: migrants }],
  };
  state.settlements.push(child);

  if (state.settlements.length <= 45 || state.settlements.length % 10 === 0) {
    state.events.push({
      id: state.nextEventId++,
      year: state.year,
      kind: 'founding',
      title: `${child.name} founded`,
      detail: `Settlers from ${parent.name} migrate to new lands.`,
      lat: child.lat,
      lng: child.lng,
      settlementId: child.id,
    });
  }
}

export function shouldAttemptMigration(rngState: number, settlementId: number, year: number): boolean {
  return (hashSeeds(rngState, settlementId, year) & 31) === 0;
}
