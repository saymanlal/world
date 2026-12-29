import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGeoGrid } from '../geoGrid';
import { createInitialState, simulateToYear } from '../engine';
import '../macroSim';
import '../culture';

function loadBakedGrid() {
  return parseGeoGrid(readFileSync(join(process.cwd(), 'public', 'world-grid.bin')));
}

describe('Phase 7: Tech, culture, education, economy, travel, war, disease, chronicle', () => {
  it('progresses through tech graph, builds schools, grows trade routes and branches culture', () => {
    const grid = loadBakedGrid();
    const start = createInitialState(42, grid);
    const end = simulateToYear(start, 2025, grid);

    // Global tech graph advanced beyond stone age
    expect(end.stats.globalTechCount).toBeGreaterThanOrEqual(10);
    // Schools appeared after writing
    expect(end.settlements.some((s) => s.schools > 0)).toBe(true);
    // Trade routes connect settlements
    expect(end.tradeRoutes.length).toBeGreaterThan(0);
    // Languages & religions branched beyond the 10 starting groups
    expect(end.languages.length).toBeGreaterThan(10);
    expect(end.religions.length).toBeGreaterThan(10);
    // Chronicle captured diverse event kinds
    const kinds = new Set(end.events.map((e) => e.kind));
    expect(kinds.has('tech')).toBe(true);
    expect(kinds.has('founding')).toBe(true);
  });
});
