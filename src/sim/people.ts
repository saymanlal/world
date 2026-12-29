import { createRng, hashSeeds, pick, rangeInt } from './prng';
import type { CultureGroup, ReligionState, SettlementState } from './types';

export type Activity =
  | 'sleep'
  | 'eat'
  | 'work'
  | 'learn'
  | 'worship'
  | 'trade'
  | 'socialise'
  | 'travel';

export type Mood = 'content' | 'curious' | 'worried' | 'hopeful' | 'tired' | 'proud' | 'grieving';

export interface Personality {
  openness: number; // 0..100
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
}

export interface PersonState {
  id: number;
  settlementId: number;
  name: string;
  age: number;
  sex: 'F' | 'M';
  job: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  facing: number;
  activity: Activity;
  walkPhase: number;
  mood: Mood;
  personality: Personality;
  needs: { hunger: number; rest: number; social: number; purpose: number };
  belief: string;
  knowledge: string[];
  parentIds: number[];
  spouseId: number | null;
  childIds: number[];
  memories: string[];
  era: 'stone' | 'bronze' | 'classical' | 'industrial' | 'modern';
}

export interface AnimalState {
  id: number;
  kind: 'dog' | 'sheep' | 'cattle' | 'horse' | 'boar';
  x: number;
  y: number;
  facing: number;
  color: number;
}

export function eraForSettlement(s: SettlementState): PersonState['era'] {
  if (s.techIds.includes('computing') || s.techIds.includes('spaceflight')) return 'modern';
  if (s.techIds.includes('electricity') || s.techIds.includes('steam')) return 'industrial';
  if (s.techIds.includes('writing') || s.techIds.includes('iron') || s.coinage) return 'classical';
  if (s.techIds.includes('farming') || s.techIds.includes('pottery') || s.techIds.includes('bronze')) {
    return 'bronze';
  }
  return 'stone';
}

const JOBS_BY_ERA: Record<PersonState['era'], readonly string[]> = {
  stone: ['Forager', 'Hunter', 'Toolmaker', 'Hearthkeeper', 'Scout', 'Elder'],
  bronze: ['Farmer', 'Herder', 'Potter', 'Weaver', 'Bronze Smith', 'Builder', 'Fisher'],
  classical: ['Farmer', 'Artisan', 'Scribe', 'Merchant', 'Scholar', 'Priest', 'Guard', 'Mason'],
  industrial: ['Engineer', 'Factory Hand', 'Rail Clerk', 'Teacher', 'Doctor', 'Merchant', 'Printer'],
  modern: ['Software Dev', 'Scientist', 'Teacher', 'Doctor', 'Architect', 'Pilot', 'Artist'],
};

/** Deterministic integer-safe unit direction (approx cos/sin via diamond projection, zero Math.sin/cos). */
function dirFromAngleIndex(idx: number): { dx: number; dy: number } {
  const step = ((idx % 16) + 16) % 16;
  const xTable = [100, 92, 71, 38, 0, -38, -71, -92, -100, -92, -71, -38, 0, 38, 71, 92];
  const yTable = [0, 38, 71, 92, 100, 92, 71, 38, 0, -38, -71, -92, -100, -92, -71, -38];
  return { dx: (xTable[step] ?? 100) / 100, dy: (yTable[step] ?? 0) / 100 };
}

function makeName(seed: number, id: number, syllables: readonly string[]): string {
  const rng = createRng(hashSeeds(seed, id, 0x51a3));
  const a = pick(rng, syllables);
  const b = pick(rng, syllables);
  const out = a + b;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function activityForHour(hour: number, s: SettlementState, personId: number): Activity {
  const offset = personId % 3;
  const h = ((hour + offset) % 24 + 24) % 24;
  if (h < 6 || h >= 22) return 'sleep';
  if (h < 7 || (h >= 12 && h < 13) || (h >= 19 && h < 20)) return 'eat';
  if (h >= 7 && h < 12) return 'work';
  if (h >= 13 && h < 16) {
    if (s.schools > 0 && personId % 5 === 0) return 'learn';
    return 'work';
  }
  if (h >= 16 && h < 17) return personId % 4 === 0 ? 'worship' : 'trade';
  if (h >= 17 && h < 19) return personId % 6 === 0 ? 'travel' : 'socialise';
  return 'socialise';
}

function anchorForActivity(
  act: Activity,
  homeX: number,
  homeY: number,
  seed: number,
  personId: number
): { tx: number; ty: number } {
  const d = dirFromAngleIndex(hashSeeds(seed, personId, 0x22) % 16);
  switch (act) {
    case 'sleep':
    case 'eat':
      return { tx: homeX, ty: homeY };
    case 'work':
      return { tx: homeX * 0.4 + d.dx * 32, ty: homeY * 0.4 + d.dy * 32 };
    case 'learn':
      return { tx: 14 * d.dx, ty: 14 * d.dy };
    case 'worship':
      return { tx: 6 * d.dx, ty: 6 * d.dy };
    case 'trade':
      return { tx: 18 * d.dx, ty: 18 * d.dy };
    case 'socialise':
      return { tx: 10 * d.dx, ty: 10 * d.dy };
    case 'travel':
      return { tx: 52 * d.dx, ty: 52 * d.dy };
  }
}

export function derivePersonAtTime(
  seed: number,
  settlement: SettlementState,
  language: CultureGroup | undefined,
  religion: ReligionState | undefined,
  personId: number,
  year: number,
  yearFraction: number
): PersonState {
  const globalId = settlement.id * 10000 + personId;
  const rng = createRng(hashSeeds(seed, settlement.id, personId, 0x99d1));
  const era = eraForSettlement(settlement);
  const syllables = language?.syllables ?? ['ka', 'ra', 'no', 'ma', 'li', 'tu'];

  const sex: 'F' | 'M' = (rangeInt(rng, 0, 1) === 0 ? 'F' : 'M');
  const maxAge = era === 'modern' ? 84 : era === 'industrial' ? 68 : 54;
  const birthOffset = rangeInt(rng, 6, maxAge);
  const age = Math.max(6, Math.min(maxAge, ((year + 10000 + birthOffset) % (maxAge - 6)) + 6));
  const job = pick(rng, JOBS_BY_ERA[era]);

  const personality: Personality = {
    openness: rangeInt(rng, 10, 95),
    conscientiousness: rangeInt(rng, 10, 95),
    extraversion: rangeInt(rng, 10, 95),
    agreeableness: rangeInt(rng, 10, 95),
    neuroticism: rangeInt(rng, 10, 95),
  };

  const homeAng = rangeInt(rng, 0, 15);
  const homeDist = rangeInt(rng, 22, settlement.tier === 'metropolis' ? 92 : settlement.tier === 'city' ? 72 : 46);
  const hDir = dirFromAngleIndex(homeAng);
  const homeX = hDir.dx * homeDist;
  const homeY = hDir.dy * homeDist;

  const dayFloat = yearFraction * 365;
  const hourFloat = (dayFloat - Math.floor(dayFloat)) * 24;
  const hour = Math.floor(hourFloat);
  const minuteFrac = hourFloat - hour;

  const activity = activityForHour(hour, settlement, personId);
  const prevActivity = activityForHour((hour + 23) % 24, settlement, personId);
  const to = anchorForActivity(activity, homeX, homeY, seed, personId);
  const from = anchorForActivity(prevActivity, homeX, homeY, seed, personId);

  // Smoothly walk between anchors in first 25% of each hour
  const t = minuteFrac < 0.25 ? minuteFrac * 4 : 1;
  const x = from.tx + (to.tx - from.tx) * t;
  const y = from.ty + (to.ty - from.ty) * t;
  const facing = ((personId * 3 + Math.floor(hourFloat)) % 16) * 0.3927;
  const walkPhase = t < 1 ? minuteFrac * 40 : 0;

  let mood: Mood = 'content';
  if (settlement.diseaseYears > 0 || settlement.droughtYears > 0) mood = 'worried';
  else if (settlement.warYears > 0) mood = 'grieving';
  else if (activity === 'sleep') mood = 'tired';
  else if (personality.openness > 72 && activity === 'learn') mood = 'curious';
  else if (personality.extraversion > 70 && activity === 'socialise') mood = 'hopeful';
  else if (personality.conscientiousness > 78 && activity === 'work') mood = 'proud';

  const memories: string[] = [`Born in ${settlement.name}`];
  if (settlement.diseaseYears > 0) memories.push('Survived the sickness season');
  if (settlement.droughtYears > 0) memories.push('Remembers the dry harvests');
  if (settlement.techIds.includes('writing')) memories.push('Saw clay records kept at the hall');
  if (settlement.techIds.includes('electricity')) memories.push('First saw lamps burn after sunset');

  const parentA = personId > 2 ? personId - 2 : 0;
  const parentB = personId > 3 ? personId - 3 : 0;
  const parentIds = parentA > 0 && parentB > 0 ? [settlement.id * 10000 + parentA, settlement.id * 10000 + parentB] : [];
  const spouseId = age >= 18 ? settlement.id * 10000 + (personId % 2 === 0 ? personId + 1 : personId - 1) : null;
  const childIds = age >= 24 ? [settlement.id * 10000 + (personId + 17)] : [];

  return {
    id: globalId,
    settlementId: settlement.id,
    name: makeName(seed, globalId, syllables),
    age,
    sex,
    job,
    homeX,
    homeY,
    x,
    y,
    facing,
    activity,
    walkPhase,
    mood,
    personality,
    needs: {
      hunger: activity === 'eat' ? 18 : 30 + ((hour * 7 + personId) % 55),
      rest: activity === 'sleep' ? 92 : 25 + (((24 - hour) * 5 + personId) % 60),
      social: activity === 'socialise' ? 88 : 20 + ((personId * 11 + hour * 3) % 60),
      purpose: activity === 'work' || activity === 'learn' ? 84 : 40 + (personId % 40),
    },
    belief: religion?.name ?? 'Spirits of the Land',
    knowledge: settlement.techIds.slice(),
    parentIds,
    spouseId,
    childIds,
    memories,
    era,
  };
}

export function visiblePersonCountForSettlement(s: SettlementState, budget = 80): number {
  return Math.max(6, Math.min(budget, Math.floor(s.population / 3) + 6));
}

export function deriveAnimalAtTime(
  seed: number,
  settlement: SettlementState,
  animalId: number,
  year: number,
  yearFraction: number
): AnimalState {
  const rng = createRng(hashSeeds(seed, settlement.id, animalId, 0xaa33));
  const kinds: AnimalState['kind'][] =
    settlement.techIds.includes('husbandry') || year > -7000
      ? ['dog', 'sheep', 'cattle', 'horse']
      : ['dog', 'boar'];
  const kind = pick(rng, kinds);
  const baseDist = rangeInt(rng, 20, 68);
  const step = Math.floor(yearFraction * 365 * 4) + animalId;
  const d = dirFromAngleIndex(step % 16);
  const color =
    kind === 'sheep'
      ? 0xe8e2d5
      : kind === 'cattle'
        ? 0x7d583d
        : kind === 'horse'
          ? 0x593d2b
          : kind === 'boar'
            ? 0x4f433b
            : 0x8d7252;

  return {
    id: animalId,
    kind,
    x: d.dx * baseDist,
    y: d.dy * baseDist,
    facing: (step % 16) * 0.3927,
    color,
  };
}

export function deriveSeasonWeather(lat: number, year: number, yearFraction: number): string {
  const winterNorth = yearFraction < 0.2 || yearFraction > 0.82;
  const winterSouth = yearFraction > 0.3 && yearFraction < 0.7;
  const isWinter = lat >= 0 ? winterNorth : winterSouth;
  const h = hashSeeds(Math.round(lat * 10), year, Math.floor(yearFraction * 24)) % 10;
  if (isWinter && Math.abs(lat) > 38 && h < 4) return 'Snow';
  if (h < 2) return 'Rain';
  if (h < 4) return 'Breeze';
  return 'Clear';
}
