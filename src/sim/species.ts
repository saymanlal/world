import type { MacroSnapshot, SpeciesState } from './types';
import { SPECIES_CATALOG } from './speciesCatalog';

export function createInitialSpecies(): SpeciesState[] {
  const animals: SpeciesState[] = SPECIES_CATALOG.map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    rangeCells: p.rangeCells,
    population: p.initialPop,
    domesticated: p.kind === 'domestic',
    extinct: false,
    preferredBiome: p.preferredBiome,
  }));

  const crops: SpeciesState[] = [
    { id: 'wheat', name: 'Wild Einkorn Wheat', kind: 'crop', rangeCells: 95, population: 140000, domesticated: false, extinct: false, preferredBiome: 4 },
    { id: 'rice', name: 'Marsh Rice', kind: 'crop', rangeCells: 85, population: 130000, domesticated: false, extinct: false, preferredBiome: 8 },
    { id: 'maize', name: 'Teosinte / Maize', kind: 'crop', rangeCells: 70, population: 90000, domesticated: false, extinct: false, preferredBiome: 7 },
    { id: 'potato', name: 'Andean Potato', kind: 'crop', rangeCells: 55, population: 70000, domesticated: false, extinct: false, preferredBiome: 9 },
  ];

  return [...animals, ...crops];
}

const DOMESTICATION_YEARS: Record<string, { year: number; lat: number; lng: number }> = {
  wheat: { year: -8500, lat: 35, lng: 40 },
  rice: { year: -7200, lat: 30, lng: 114 },
  maize: { year: -6500, lat: 19, lng: -99 },
  potato: { year: -5500, lat: -13, lng: -72 },
  sheep: { year: -8000, lat: 34, lng: 41 },
  goat: { year: -7800, lat: 35, lng: 46 },
  cow: { year: -7400, lat: 34, lng: 41 },
  boar: { year: -7200, lat: 36, lng: 40 },
  cat: { year: -6200, lat: 31, lng: 31 },
  horse: { year: -3800, lat: 48, lng: 62 },
  camel: { year: -2600, lat: 24, lng: 46 },
};

export function stepSpecies(state: MacroSnapshot): void {
  const totalPop = state.stats.totalPopulation;
  const hasFarming = state.settlements.some((s) => s.techIds.includes('farming'));
  const hasAnimalHusb = state.settlements.some((s) => s.techIds.includes('husbandry'));
  const hasWriting = state.settlements.some((s) => s.techIds.includes('writing'));
  const year = state.year;

  for (const sp of state.species) {
    if (sp.extinct) continue;

    const dom = DOMESTICATION_YEARS[sp.id];
    if (!sp.domesticated && dom && year > dom.year) {
      if ((sp.kind === 'crop' && (hasFarming || year > -7800)) || (sp.kind === 'wild' && (hasAnimalHusb || year > -7000))) {
        sp.domesticated = true;
        if (sp.kind === 'wild') sp.kind = 'domestic';
        state.events.push({
          id: state.nextEventId++,
          year,
          kind: 'species',
          title: `${sp.name} domesticated`,
          detail: `Herding and breeding expand across settlements.`,
          lat: dom.lat,
          lng: dom.lng,
        });
      }
    }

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

    if (sp.domesticated) {
      const target = Math.min(25_000_000, Math.max(50000, Math.floor(totalPop * (sp.kind === 'crop' ? 0.45 : 0.22))));
      if (sp.population < target) {
        sp.population += Math.max(100, Math.floor((target - sp.population) / 120));
      } else if (sp.population > target) {
        sp.population -= Math.max(50, Math.floor((sp.population - target) / 200));
      }
      sp.rangeCells = Math.min(1800, 120 + (hasWriting ? 35 : 0) + Math.floor(sp.population / 20000));
    } else {
      const pressure = Math.min(110, Math.floor(totalPop / 1_200_000));
      sp.population = Math.max(12000, sp.population - pressure);
      sp.rangeCells = Math.max(40, Math.floor(sp.population / 1200));
    }
  }
}
