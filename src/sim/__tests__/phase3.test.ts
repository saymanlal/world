import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGeoGrid } from '../geoGrid';
import { createInitialState, simulateToYear } from '../engine';
import '../macroSim';

function loadBakedGrid() {
  const buf = readFileSync(join(process.cwd(), 'public', 'world-grid.bin'));
  return parseGeoGrid(buf);
}

describe('Phase 3: Macro simulation 12,500-year stability', () => {
  it('runs 10,000 BCE to 2500 CE without collapse or runaway growth', () => {
    const grid = loadBakedGrid();
    const start = createInitialState(42, grid);
    expect(start.settlements.length).toBeGreaterThanOrEqual(8);

    const mid = simulateToYear(start, -4000, grid);
    expect(mid.stats.totalPopulation).toBeGreaterThan(start.stats.totalPopulation);
    expect(mid.settlements.length).toBeGreaterThan(start.settlements.length);

    const end = simulateToYear(mid, 2500, grid);
    expect(end.year).toBe(2500);
    expect(end.stats.totalPopulation).toBeGreaterThan(5000);
    expect(end.stats.totalPopulation).toBeLessThan(25_000_000_000);
    expect(end.settlements.length).toBeGreaterThanOrEqual(20);
    expect(end.settlements.length).toBeLessThanOrEqual(120);

    // Check species evolution
    const mammoth = end.species.find((s) => s.id === 'mammoth');
    expect(mammoth?.extinct).toBe(true);
    const wheat = end.species.find((s) => s.id === 'wheat');
    expect(wheat?.domesticated).toBe(true);
  });

  it('produces identical state for identical seed across runs', () => {
    const grid = loadBakedGrid();
    const a = simulateToYear(createInitialState(999, grid), -6000, grid);
    const b = simulateToYear(createInitialState(999, grid), -6000, grid);
    expect(a.stats).toEqual(b.stats);
    expect(a.settlements.length).toBe(b.settlements.length);
    expect(a.rngState).toBe(b.rngState);
  });
});
