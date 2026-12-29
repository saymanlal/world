import { createRng, hashSeeds, pick, rangeInt } from './prng';
import type { MacroSnapshot, SettlementState } from './types';

export interface BloodlineNode {
  generation: number;
  year: number;
  name: string;
  settlementId: number;
  settlementName: string;
  lat: number;
  lng: number;
}

export function traceBloodline(
  seed: number,
  snapshot: MacroSnapshot,
  startSettlementId: number,
  localPersonId: number,
  maxGenerations = 12
): BloodlineNode[] {
  const start = snapshot.settlements.find((s) => s.id === startSettlementId);
  if (!start || snapshot.settlements.length === 0) return [];

  const nodes: BloodlineNode[] = [];
  let cur: SettlementState = start;
  let curYear = Math.min(snapshot.year, start.foundedYear + Math.max(0, Math.floor((snapshot.year - start.foundedYear) * 0.25)));
  const span = Math.max(30, snapshot.year - curYear);
  const stepYears = Math.max(24, Math.floor(span / maxGenerations));

  for (let g = 0; g < maxGenerations; g++) {
    const lang = snapshot.languages.find((l) => l.id === cur.languageId);
    const syl = lang?.syllables ?? ['ka', 'ra', 'no', 'ma', 'li', 'tu'];
    const rng = createRng(hashSeeds(seed, startSettlementId, localPersonId, g * 97));
    const nameRaw = pick(rng, syl) + pick(rng, syl);
    const name = nameRaw.charAt(0).toUpperCase() + nameRaw.slice(1);

    nodes.push({
      generation: g + 1,
      year: Math.min(snapshot.year, curYear + g * stepYears),
      name,
      settlementId: cur.id,
      settlementName: cur.name,
      lat: cur.lat,
      lng: cur.lng,
    });

    // Descendants occasionally migrate along trade partners or nearby cities
    if (cur.tradePartnerIds.length > 0 && rangeInt(rng, 0, 2) === 0) {
      const pid = pick(rng, cur.tradePartnerIds);
      const nextCity = snapshot.settlements.find((s) => s.id === pid);
      if (nextCity) cur = nextCity;
    } else if (snapshot.settlements.length > 1 && rangeInt(rng, 0, 4) === 0) {
      cur = pick(rng, snapshot.settlements);
    }
  }

  return nodes;
}
