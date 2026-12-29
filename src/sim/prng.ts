// Seeded deterministic 32-bit integer PRNG (Mulberry32 + SplitMix32 mix).
// No Math.random, Date.now, or transcendental Math functions allowed.

export interface Rng {
  state: number;
}

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return mix32(h);
}

export function mix32(x: number): number {
  let z = (x + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) | 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) | 0;
  return (z ^ (z >>> 16)) >>> 0;
}

export function hashSeeds(a: number, b: number, c = 0, d = 0): number {
  let h = mix32(a | 0);
  h = mix32(h ^ Math.imul(b | 0, 0x27d4eb2d));
  h = mix32(h ^ Math.imul(c | 0, 0x165667b1));
  h = mix32(h ^ Math.imul(d | 0, 0xd3a2646c));
  return h >>> 0;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

export function nextU32(rng: Rng): number {
  let t = (rng.state = (rng.state + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

/** Deterministic float in [0, 1). */
export function nextFloat(rng: Rng): number {
  return nextU32(rng) / 4294967296;
}

/** Deterministic integer in [min, max] inclusive. */
export function rangeInt(rng: Rng, min: number, max: number): number {
  if (max <= min) return min | 0;
  const span = (max - min + 1) >>> 0;
  return (min + (nextU32(rng) % span)) | 0;
}

/** Deterministic float in [min, max). */
export function rangeFloat(rng: Rng, min: number, max: number): number {
  return min + nextFloat(rng) * (max - min);
}

/** Returns true with integer percentage probability num / den. */
export function chanceRatio(rng: Rng, num: number, den: number): boolean {
  if (num <= 0) return false;
  if (num >= den) return true;
  return (nextU32(rng) % (den >>> 0)) < (num >>> 0);
}

export function chance(rng: Rng, prob: number): boolean {
  if (prob <= 0) return false;
  if (prob >= 1) return true;
  return nextFloat(rng) < prob;
}

export function pick<T>(rng: Rng, arr: readonly T[]): T {
  const idx = nextU32(rng) % arr.length;
  return arr[idx] as T;
}

export function forkRng(rng: Rng, salt: number): Rng {
  return createRng(hashSeeds(nextU32(rng), salt));
}

export function isqrt(n: number): number {
  if (n <= 0) return 0;
  let x = n | 0;
  let y = (x + 1) >> 1;
  while (y < x) {
    x = y;
    y = (x + Math.floor(n / x)) >> 1;
  }
  return x;
}
