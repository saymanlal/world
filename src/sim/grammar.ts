import { createRng, hashSeeds, pick } from './prng';
import { INTENTS_PART_A, type GrammarEra, type IntentDef } from './grammarIntentsA';
import { INTENTS_PART_B } from './grammarIntentsB';
import type { PersonState } from './people';
import type { SettlementState } from './types';

export const ALL_INTENTS: readonly IntentDef[] = [...INTENTS_PART_A, ...INTENTS_PART_B];

const ERA_RANK: Record<GrammarEra, number> = {
  stone: 0,
  bronze: 1,
  classical: 2,
  industrial: 3,
  modern: 4,
};

export const FORBIDDEN_TERMS_BY_ERA: Record<GrammarEra, readonly string[]> = {
  stone: ['money', 'coin', 'coins', 'price', 'prices', 'bank', 'banking', 'market', 'electricity', 'electric', 'train', 'steam', 'factory', 'computer', 'software', 'airplane', 'jet', 'satellite', 'spaceflight', 'school', 'book', 'newspaper', 'vaccine'],
  bronze: ['money', 'coin', 'coins', 'price', 'prices', 'bank', 'banking', 'electricity', 'electric', 'train', 'steam', 'factory', 'computer', 'software', 'airplane', 'jet', 'satellite', 'spaceflight', 'newspaper', 'vaccine'],
  classical: ['electricity', 'electric', 'train', 'steam', 'factory', 'computer', 'software', 'airplane', 'jet', 'satellite', 'spaceflight', 'digital'],
  industrial: ['computer', 'software', 'airplane', 'jet', 'satellite', 'spaceflight', 'digital', 'subway'],
  modern: [],
};

export interface ConversationTurn {
  speakerId: number;
  speakerName: string;
  intentId: string;
  text: string;
}

function interpolate(
  template: string,
  selfName: string,
  otherName: string,
  cityName: string,
  religionName: string
): string {
  return template
    .replace(/\{self\}/g, selfName)
    .replace(/\{other\}/g, otherName)
    .replace(/\{city\}/g, cityName)
    .replace(/\{religion\}/g, religionName);
}

export function eligibleIntents(era: GrammarEra, settlement: SettlementState): IntentDef[] {
  const rank = ERA_RANK[era];
  return ALL_INTENTS.filter((intent) => {
    if (ERA_RANK[intent.minEra] > rank) return false;
    if (intent.id === 'coin_money' && !settlement.coinage) return false;
    if (intent.id === 'school_learn' && settlement.schools <= 0) return false;
    if (intent.id === 'weather_drought' && settlement.droughtYears <= 0) return false;
    if (intent.id === 'health_sickness' && settlement.diseaseYears <= 0) return false;
    if (intent.id === 'war_fear' && settlement.warYears <= 0) return false;
    return true;
  });
}

function pickIntent(
  seed: number,
  person: PersonState,
  settlement: SettlementState,
  year: number,
  hourBucket: number
): IntentDef {
  const rng = createRng(hashSeeds(seed, person.id, year, hourBucket));
  const pool = eligibleIntents(person.era, settlement);

  // Bias toward urgent world conditions or active mood
  if (settlement.diseaseYears > 0 && hashSeeds(seed, person.id, 11) % 3 === 0) {
    const found = pool.find((i) => i.id === 'health_sickness');
    if (found) return found;
  }
  if (settlement.droughtYears > 0 && hashSeeds(seed, person.id, 13) % 3 === 0) {
    const found = pool.find((i) => i.id === 'weather_drought');
    if (found) return found;
  }
  if (settlement.warYears > 0 && hashSeeds(seed, person.id, 17) % 3 === 0) {
    const found = pool.find((i) => i.id === 'war_fear');
    if (found) return found;
  }
  if (person.activity === 'eat') {
    const found = pool.find((i) => i.id === 'hungry_craving');
    if (found) return found;
  }
  if (person.activity === 'sleep') {
    const found = pool.find((i) => i.id === 'sleep_tired');
    if (found) return found;
  }
  if (person.activity === 'learn' && ERA_RANK[person.era] >= 2) {
    const learnPool = pool.filter((i) => i.tag === 'learn');
    if (learnPool.length > 0) return pick(rng, learnPool);
  }
  if (person.activity === 'worship') {
    const belPool = pool.filter((i) => i.tag === 'belief');
    if (belPool.length > 0) return pick(rng, belPool);
  }

  return pick(rng, pool);
}

export function deriveThought(
  seed: number,
  person: PersonState,
  settlement: SettlementState,
  year: number,
  yearFraction: number
): string {
  const hourBucket = Math.floor(yearFraction * 365 * 24);
  const intent = pickIntent(seed, person, settlement, year, hourBucket);
  const rng = createRng(hashSeeds(seed, person.id, year, hourBucket + 7));
  const raw = pick(rng, intent.lines);
  return interpolate(raw, person.name, 'friend', settlement.name, person.belief);
}

export function deriveConversation(
  seed: number,
  personA: PersonState,
  personB: PersonState,
  settlement: SettlementState,
  year: number,
  yearFraction: number
): ConversationTurn[] {
  const hourBucket = Math.floor(yearFraction * 365 * 24);
  const intent1 = pickIntent(seed, personA, settlement, year, hourBucket);
  const rng1 = createRng(hashSeeds(seed, personA.id, personB.id, hourBucket));
  const line1 = interpolate(pick(rng1, intent1.lines), personA.name, personB.name, settlement.name, personA.belief);
  const reply1 = interpolate(pick(rng1, intent1.replies), personB.name, personA.name, settlement.name, personB.belief);

  const intent2 = pickIntent(seed, personB, settlement, year, hourBucket + 19);
  const line2 = interpolate(pick(rng1, intent2.lines), personB.name, personA.name, settlement.name, personB.belief);
  const reply2 = interpolate(pick(rng1, intent2.replies), personA.name, personB.name, settlement.name, personA.belief);

  return [
    { speakerId: personA.id, speakerName: personA.name, intentId: intent1.id, text: line1 },
    { speakerId: personB.id, speakerName: personB.name, intentId: `${intent1.id}_reply`, text: reply1 },
    { speakerId: personB.id, speakerName: personB.name, intentId: intent2.id, text: line2 },
    { speakerId: personA.id, speakerName: personA.name, intentId: `${intent2.id}_reply`, text: reply2 },
  ];
}
