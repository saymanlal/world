export type HabitatKind = 'savanna' | 'forest' | 'plains' | 'mountain' | 'desert' | 'domestic' | 'sky' | 'ocean' | 'freshwater' | 'polar';
export type AnimalBehavior = 'herd' | 'graze' | 'hunt' | 'flee' | 'migrate' | 'drink' | 'sleep' | 'breed' | 'die';

export interface SpeciesProfile {
  id: string;
  name: string;
  kind: 'wild' | 'domestic' | 'crop';
  habitat: HabitatKind;
  relativeSize: number; // 0.2..3.6
  speed: number;        // m/s visual speed
  color: number;
  accentColor: number;
  preferredBiome: number;
  initialPop: number;
  rangeCells: number;
  isAquatic?: boolean;
  isFlying?: boolean;
}

export const SPECIES_CATALOG: readonly SpeciesProfile[] = [
  { id: 'elephant', name: 'African Elephant', kind: 'wild', habitat: 'savanna', relativeSize: 2.8, speed: 3.5, color: 0x7b7874, accentColor: 0xe6dfd3, preferredBiome: 5, initialPop: 140000, rangeCells: 320 },
  { id: 'tiger', name: 'Bengal Tiger', kind: 'wild', habitat: 'forest', relativeSize: 1.4, speed: 6.8, color: 0xd97b29, accentColor: 0x241d17, preferredBiome: 6, initialPop: 42000, rangeCells: 220 },
  { id: 'lion', name: 'Savanna Lion', kind: 'wild', habitat: 'savanna', relativeSize: 1.35, speed: 6.4, color: 0xc99c55, accentColor: 0x7a5123, preferredBiome: 5, initialPop: 68000, rangeCells: 280 },
  { id: 'wolf', name: 'Grey Wolf', kind: 'wild', habitat: 'forest', relativeSize: 0.95, speed: 6.2, color: 0x7c8288, accentColor: 0xd6dce2, preferredBiome: 3, initialPop: 260000, rangeCells: 720 },
  { id: 'bear', name: 'Brown Bear', kind: 'wild', habitat: 'forest', relativeSize: 1.7, speed: 4.5, color: 0x5c3f28, accentColor: 0x3b2819, preferredBiome: 3, initialPop: 95000, rangeCells: 390 },
  { id: 'deer', name: 'Red Deer', kind: 'wild', habitat: 'forest', relativeSize: 1.1, speed: 7.4, color: 0x9b6b43, accentColor: 0xf2e8d5, preferredBiome: 4, initialPop: 480000, rangeCells: 640 },
  { id: 'horse', name: 'Steppe Horse', kind: 'wild', habitat: 'plains', relativeSize: 1.45, speed: 8.6, color: 0x8f5b34, accentColor: 0x2e2118, preferredBiome: 5, initialPop: 190000, rangeCells: 310 },
  { id: 'cow', name: 'Aurochs / Cattle', kind: 'wild', habitat: 'plains', relativeSize: 1.5, speed: 3.1, color: 0x765038, accentColor: 0xeae2d6, preferredBiome: 5, initialPop: 380000, rangeCells: 420 },
  { id: 'goat', name: 'Mountain Goat', kind: 'wild', habitat: 'mountain', relativeSize: 0.78, speed: 4.6, color: 0xd6d1c6, accentColor: 0x5c5347, preferredBiome: 9, initialPop: 290000, rangeCells: 310 },
  { id: 'sheep', name: 'Mouflon / Sheep', kind: 'wild', habitat: 'mountain', relativeSize: 0.8, speed: 3.6, color: 0xe6e0d2, accentColor: 0x4b4237, preferredBiome: 9, initialPop: 340000, rangeCells: 290 },
  { id: 'camel', name: 'Dromedary Camel', kind: 'wild', habitat: 'desert', relativeSize: 1.65, speed: 4.9, color: 0xc29b61, accentColor: 0x8c6838, preferredBiome: 1, initialPop: 130000, rangeCells: 260 },
  { id: 'dog', name: 'Domestic Dog', kind: 'domestic', habitat: 'domestic', relativeSize: 0.72, speed: 6.0, color: 0xa67c52, accentColor: 0x3b2a1c, preferredBiome: 4, initialPop: 110000, rangeCells: 240 },
  { id: 'cat', name: 'Domestic Cat', kind: 'domestic', habitat: 'domestic', relativeSize: 0.45, speed: 5.5, color: 0x787e85, accentColor: 0xf4ece1, preferredBiome: 4, initialPop: 90000, rangeCells: 200 },
  { id: 'chicken', name: 'Jungle Fowl / Chicken', kind: 'domestic', habitat: 'domestic', relativeSize: 0.35, speed: 3.8, color: 0xeae1cf, accentColor: 0xc93b2b, preferredBiome: 6, initialPop: 420000, rangeCells: 380 },
  { id: 'eagle', name: 'Golden Eagle', kind: 'wild', habitat: 'sky', relativeSize: 0.85, speed: 12.0, color: 0x4f3924, accentColor: 0xe8c47a, preferredBiome: 9, initialPop: 85000, rangeCells: 620, isFlying: true },
  { id: 'crow', name: 'Carrion Crow', kind: 'wild', habitat: 'sky', relativeSize: 0.42, speed: 9.2, color: 0x1e242b, accentColor: 0x49535e, preferredBiome: 4, initialPop: 640000, rangeCells: 820, isFlying: true },
  { id: 'shark', name: 'Ocean Shark', kind: 'wild', habitat: 'ocean', relativeSize: 2.0, speed: 7.2, color: 0x5d7284, accentColor: 0xd9e4ec, preferredBiome: 0, initialPop: 210000, rangeCells: 950, isAquatic: true },
  { id: 'whale', name: 'Blue Whale', kind: 'wild', habitat: 'ocean', relativeSize: 3.6, speed: 5.2, color: 0x2f5373, accentColor: 0x99bcd4, preferredBiome: 0, initialPop: 72000, rangeCells: 1100, isAquatic: true },
  { id: 'fish', name: 'Coastal Fish', kind: 'wild', habitat: 'freshwater', relativeSize: 0.32, speed: 4.5, color: 0x58b8d6, accentColor: 0xcff2ff, preferredBiome: 0, initialPop: 1400000, rangeCells: 1200, isAquatic: true },
  { id: 'bee', name: 'Honey Bee', kind: 'wild', habitat: 'plains', relativeSize: 0.22, speed: 6.5, color: 0xf2c94c, accentColor: 0x1c1c1c, preferredBiome: 4, initialPop: 2200000, rangeCells: 780, isFlying: true },
  { id: 'boar', name: 'Wild Boar / Pig', kind: 'wild', habitat: 'forest', relativeSize: 0.9, speed: 4.8, color: 0x6b4c39, accentColor: 0x3b2a1e, preferredBiome: 4, initialPop: 620000, rangeCells: 510 },
  { id: 'mammoth', name: 'Steppe Mammoth', kind: 'wild', habitat: 'polar', relativeSize: 3.2, speed: 2.9, color: 0x5a4332, accentColor: 0xe6dac5, preferredBiome: 2, initialPop: 28000, rangeCells: 180 },
  { id: 'dolphin', name: 'Bottlenose Dolphin', kind: 'wild', habitat: 'ocean', relativeSize: 1.5, speed: 8.5, color: 0x6b8fa8, accentColor: 0xd9e8f2, preferredBiome: 0, initialPop: 310000, rangeCells: 880, isAquatic: true },
  { id: 'crocodile', name: 'River Crocodile', kind: 'wild', habitat: 'freshwater', relativeSize: 1.85, speed: 3.6, color: 0x4b5c3e, accentColor: 0x8d9b6f, preferredBiome: 6, initialPop: 110000, rangeCells: 290, isAquatic: true },
  { id: 'fox', name: 'Red Fox', kind: 'wild', habitat: 'forest', relativeSize: 0.65, speed: 6.6, color: 0xc45a28, accentColor: 0xf5ece1, preferredBiome: 4, initialPop: 340000, rangeCells: 660 },
  { id: 'penguin', name: 'Emperor Penguin', kind: 'wild', habitat: 'polar', relativeSize: 0.6, speed: 3.2, color: 0x1d2630, accentColor: 0xf2f6fa, preferredBiome: 2, initialPop: 220000, rangeCells: 240 },
];

export const ANIMAL_BEHAVIORS: readonly AnimalBehavior[] = [
  'herd',
  'graze',
  'hunt',
  'flee',
  'migrate',
  'drink',
  'sleep',
  'breed',
  'die',
];

export function behaviorForAnimal(
  speciesId: string,
  phase: number,
  hunger: number,
  predatorNear: boolean
): AnimalBehavior {
  if (phase > 0.96) return 'die';
  if (predatorNear && speciesId !== 'lion' && speciesId !== 'tiger' && speciesId !== 'bear' && speciesId !== 'shark' && speciesId !== 'crocodile') {
    return 'flee';
  }
  if (hunger > 75 && (speciesId === 'lion' || speciesId === 'tiger' || speciesId === 'wolf' || speciesId === 'eagle' || speciesId === 'shark' || speciesId === 'crocodile')) {
    return 'hunt';
  }
  if (phase < 0.14) return 'sleep';
  if (phase < 0.28) return 'drink';
  if (phase < 0.45) return 'graze';
  if (phase < 0.62) return 'herd';
  if (phase < 0.78) return 'migrate';
  if (phase < 0.9) return 'breed';
  return 'graze';
}

export function getSpeciesProfile(id: string): SpeciesProfile {
  return SPECIES_CATALOG.find((s) => s.id === id) ?? SPECIES_CATALOG[0]!;
}
