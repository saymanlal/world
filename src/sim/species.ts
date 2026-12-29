import type { MacroSnapshot, SpeciesState } from './types';

export function createInitialSpecies(): SpeciesState[] {
  return [
    { id: 'mammoth', name: 'Steppe Mammoth', kind: 'wild', rangeCells: 180, population: 28000, domesticated: false, extinct: false, preferredBiome: 2 },
    { id: 'aurochs', name: 'Aurochs / Cattle', kind: 'wild', rangeCells: 420, population: 380000, domesticated: false, extinct: false, preferredBiome: 5 },
    { id: 'boar', name: 'Wild Boar / Pig', kind: 'wild', rangeCells: 510, population: 620000, domesticated: false, extinct: false, preferredBiome: 4 },
    { id: 'wolf', name: 'Grey Wolf / Dog', kind: 'wild', rangeCells: 720, population: 260000, domesticated: true, extinct: false, preferredBiome: 3 },
    { id: 'horse', name: 'Steppe Horse', kind: 'wild', rangeCells: 310, population: 190000, domesticated: false, extinct: false, preferredBiome: 5 },
    { id: 'sheep', name: 'Mouflon / Sheep', kind: 'wild', rangeCells: 290, population: 340000, domesticated: false, extinct: false, preferredBiome: 9 },
    { id: 'wheat', name: 'Wild Einkorn Wheat', kind: 'crop', rangeCells: 95, population: 140000, domesticated: false, extinct: false, preferredBiome: 4 },
    { id: 'rice', name: 'Marsh Rice', kind: 'crop', rangeCells: 85, population: 130000, domesticated: false, extinct: false, preferredBiome: 8 },
    { id: 'maize', name: 'Teosinte / Maize', kind: 'crop', rangeCells: 70, population: 90000, domesticated: false, extinct: false, preferredBiome: 7 },
    { id: 'potato', name: 'Andean Potato', kind: 'crop', rangeCells: 55, population: 70000, domesticated: false, extinct: false, preferredBiome: 9 },
  ];
}

export function stepSpecies(state: MacroSnapshot): void {
  const totalPop = state.stats.totalPopulation;
  const hasFarming = state.settlements.some((s) => s.techIds.includes('farming'));
  const hasAnimalHusb = state.settlements.some((s) => s.techIds.includes('husbandry'));
  const hasWriting = state.settlements.some((s) => s.techIds.includes('writing'));
  const year = state.year;

  for (const sp of state.species) {
    if (sp.extinct) continue;

    // Domestication triggers
    if (!sp.domesticated) {
      if (sp.kind === 'crop' && (hasFarming || year > -7800)) {
        if ((sp.id === 'wheat' && year > -8500) || (sp.id === 'rice' && year > -7200) || (sp.id === 'maize' && year > -6500) || (sp.id === 'potato' && year > -5500)) {
          sp.domesticated = true;
          state.events.push({
            id: state.nextEventId++,
            year,
            kind: 'species',
            title: `${sp.name} domesticated`,
            detail: `Cultivation spreads across suitable regions.`,
            lat: sp.id === 'maize' ? 19 : sp.id === 'potato' ? -13 : sp.id === 'rice' ? 30 : 35,
            lng: sp.id === 'maize' ? -99 : sp.id === 'potato' ? -72 : sp.id === 'rice' ? 114 : 40,
          });
        }
      } else if (sp.kind === 'wild' && sp.id !== 'mammoth' && (hasAnimalHusb || year > -7000)) {
        if ((sp.id === 'sheep' && year > -8000) || (sp.id === 'aurochs' && year > -7400) || (sp.id === 'boar' && year > -7200) || (sp.id === 'horse' && year > -3800)) {
          sp.domesticated = true;
          sp.kind = 'domestic';
          state.events.push({
            id: state.nextEventId++,
            year,
            kind: 'species',
            title: `${sp.name} domesticated`,
            detail: `Herding boosts food security and travel.`,
            lat: sp.id === 'horse' ? 48 : 34,
            lng: sp.id === 'horse' ? 62 : 41,
          });
        }
      }
    }

    // Mammoth decline & extinction
    if (sp.id === 'mammoth') {
      const pressure = totalPop > 100000 ? 12 : totalPop > 10000 ? 4 : 1;
      const warming = state.stats.climateTempOffset > 2 ? 2 : 0;
      sp.population = Math.max(0, sp.population - (pressure + warming));
      sp.rangeCells = Math.max(0, Math.floor((sp.population / 28000) * 180));
      if (sp.population === 0 && !sp.extinct) {
        sp.extinct = true;
        state.events.push({
          id: state.nextEventId++,
          year,
          kind: 'species',
          title: 'Steppe Mammoth extinct',
          detail: 'Warming climates and hunting pressure end the last herds.',
          lat: 70,
          lng: 135,
        });
      }
      continue;
    }

    // Domesticated species thrive alongside humans; wild ones modestly shrink with urbanization
    if (sp.domesticated) {
      const target = Math.min(25_000_000, Math.max(50000, Math.floor(totalPop * (sp.kind === 'crop' ? 0.45 : 0.25))));
      if (sp.population < target) {
        sp.population += Math.max(100, Math.floor((target - sp.population) / 120));
      } else if (sp.population > target) {
        sp.population -= Math.max(50, Math.floor((sp.population - target) / 200));
      }
      const boost = hasWriting ? 35 : 0;
      sp.rangeCells = Math.min(1800, 120 + boost + Math.floor(sp.population / 20000));
    } else {
      const pressure = Math.min(120, Math.floor(totalPop / 1_000_000));
      sp.population = Math.max(15000, sp.population - pressure);
      sp.rangeCells = Math.max(40, Math.floor(sp.population / 1200));
    }
  }
}
