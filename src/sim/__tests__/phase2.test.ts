import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng, nextU32, rangeInt, hashString } from '../prng';
import { parseGeoGrid, sampleGeo } from '../geoGrid';
import {
  cloneSnapshot,
  createInitialState,
  parseYearInput,
  simulateToYear,
  stepOneYear,
} from '../engine';
import { MIN_YEAR, SNAPSHOT_INTERVAL, type MacroSnapshot } from '../types';

function loadBakedGrid() {
  const buf = readFileSync(join(process.cwd(), 'public', 'world-grid.bin'));
  return parseGeoGrid(buf);
}

describe('Phase 2: PRNG, geo grid, snapshots & clock', () => {
  it('PRNG is deterministic for identical seeds', () => {
    const a = createRng(hashString('terra-live'));
    const b = createRng(hashString('terra-live'));
    for (let i = 0; i < 50; i++) {
      expect(nextU32(a)).toBe(nextU32(b));
      expect(rangeInt(a, -10, 42)).toBe(rangeInt(b, -10, 42));
    }
  });

  it('baked geo grid has valid continents, oceans, and rivers', () => {
    const grid = loadBakedGrid();
    // Nile delta/valley
    const nile = sampleGeo(grid, 29, 31);
    expect(nile.isLand).toBe(true);
    expect(nile.hasRiver).toBe(true);
    // Mesopotamia
    const mes = sampleGeo(grid, 33, 44);
    expect(mes.isLand).toBe(true);
    expect(mes.hasRiver).toBe(true);
    // Pacific Ocean
    const pacific = sampleGeo(grid, 0, -150);
    expect(pacific.isLand).toBe(false);
    // Atlantic Ocean
    const atlantic = sampleGeo(grid, 25, -45);
    expect(atlantic.isLand).toBe(false);
    // Antarctica
    const antarctica = sampleGeo(grid, -80, 0);
    expect(antarctica.isLand).toBe(true);
  });

  it('jumping to a year via nearest snapshot + replay equals playing to it', () => {
    const grid = loadBakedGrid();
    const played = createInitialState(1337, grid);
    const snapshots = new Map<number, MacroSnapshot>();
    snapshots.set(played.year, cloneSnapshot(played));

    const target = -8500;
    while (played.year < target) {
      stepOneYear(played, grid);
      if (played.year % SNAPSHOT_INTERVAL === 0) {
        snapshots.set(played.year, cloneSnapshot(played));
      }
    }

    // Jump from nearest earlier snapshot (or start)
    const snapYear = Math.floor(target / SNAPSHOT_INTERVAL) * SNAPSHOT_INTERVAL;
    const base = snapshots.get(snapYear - 100) ?? createInitialState(1337, grid);
    const jumped = simulateToYear(base, target, grid);

    expect(jumped).toEqual(played);

    // Reverse back to -9237 and compare with exact replay from MIN_YEAR
    const earlier = simulateToYear(createInitialState(1337, grid), -9237, grid);
    const reversed = simulateToYear(snapshots.get(-9250)!, -9237, grid);
    expect(reversed).toEqual(earlier);
    expect(MIN_YEAR).toBe(-10000);
  });

  it('parses BCE/CE dates properly', () => {
    expect(parseYearInput('10,000 BCE')).toBe(-10000);
    expect(parseYearInput('500 bc')).toBe(-500);
    expect(parseYearInput('1969 CE')).toBe(1969);
    expect(parseYearInput('2025')).toBe(2025);
    expect(parseYearInput('invalid')).toBeNull();
  });
});
