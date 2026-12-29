import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGeoGrid } from '../geoGrid';
import { createInitialState, simulateToYear } from '../engine';
import { deriveGlobeCarriers, deriveSmokeParticle } from '../motion';
import { stepVisualClock } from '../../state/visualClock';
import '../macroSim';
import '../culture';

function loadBakedGrid() {
  return parseGeoGrid(readFileSync(join(process.cwd(), 'public', 'world-grid.bin')));
}

describe('Step 1: Visual clock and pure motion engine', () => {
  it('visual clock freezes on pause, moves forward at all speeds, and runs backwards on reverse', () => {
    // Freezes on pause
    expect(stepVisualClock(12.5, 0.016, false, false, '100y')).toBe(12.5);
    expect(stepVisualClock(12.5, 0.016, false, true, '1d')).toBe(12.5);

    // Moves forward even at 1y/s, 10y/s, 100y/s
    const t1y = stepVisualClock(0, 0.05, true, false, '1y');
    const t100y = stepVisualClock(0, 0.05, true, false, '100y');
    expect(t1y).toBeGreaterThan(0);
    expect(t100y).toBeGreaterThan(t1y);

    // Runs backwards on reverse
    const back = stepVisualClock(t1y, 0.05, true, true, '1y');
    expect(back).toBeCloseTo(0, 6);
  });

  it('globe carriers and smoke particles are pure functions of (seed, id, visualTime)', () => {
    const grid = loadBakedGrid();
    const snap = simulateToYear(createInitialState(42, grid), 100, grid);

    const cA = deriveGlobeCarriers(42, snap, 3.25);
    const cB = deriveGlobeCarriers(42, snap, 3.25);
    expect(cA).toEqual(cB);
    expect(cA.length).toBeGreaterThan(0);

    const cLater = deriveGlobeCarriers(42, snap, 5.5);
    expect(cLater).not.toEqual(cA);

    const sA = deriveSmokeParticle(42, 1, 2, 1.5);
    const sB = deriveSmokeParticle(42, 1, 2, 1.5);
    expect(sA).toEqual(sB);
    expect(sA.z).toBeGreaterThan(6);
  });
});
