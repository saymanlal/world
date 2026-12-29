import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGeoGrid } from '../geoGrid';
import { createInitialState, simulateToYear } from '../engine';
import { traceBloodline } from '../bloodline';
import { decodeMomentUrl, encodeMomentUrl } from '../../state/momentLinks';
import '../macroSim';
import '../culture';

function loadBakedGrid() {
  return parseGeoGrid(readFileSync(join(process.cwd(), 'public', 'world-grid.bin')));
}

describe('Phase 8: What If, Moment links, Bloodline', () => {
  it('Moment URL round-trip reproduces exact parameters and simulation state', () => {
    const grid = loadBakedGrid();
    const interventions = [
      {
        id: 'iv1',
        year: -4000,
        type: 'early_electricity' as const,
        lat: 33.4,
        lng: 43.8,
        label: 'Spark of Uruki',
        severity: 2,
      },
    ];
    const url = encodeMomentUrl(
      {
        seed: 777,
        year: -2000,
        camera: { lat: 33.4, lng: 43.8, zoom: 11.2, pitch: 52, bearing: 10 },
        interventions,
        settlementId: 1,
        personId: 5,
      },
      'https://terra-live.vercel.app/'
    );
    const search = url.slice(url.indexOf('?'));
    const decoded = decodeMomentUrl(search);
    expect(decoded).not.toBeNull();
    expect(decoded!.seed).toBe(777);
    expect(decoded!.year).toBe(-2000);
    expect(decoded!.settlementId).toBe(1);
    expect(decoded!.personId).toBe(5);
    expect(decoded!.interventions[0]?.label).toBe('Spark of Uruki');

    const base = simulateToYear(createInitialState(777, grid, []), -2000, grid);
    const forked = simulateToYear(createInitialState(777, grid, decoded!.interventions), -2000, grid);
    // Early electricity visibly boosts population & tech
    expect(forked.stats.totalPopulation).not.toBe(base.stats.totalPopulation);
  });

  it('Bloodline traces deterministic descendants across centuries', () => {
    const grid = loadBakedGrid();
    const snap = simulateToYear(createInitialState(42, grid), 1000, grid);
    const a = traceBloodline(42, snap, 1, 3, 10);
    const b = traceBloodline(42, snap, 1, 3, 10);
    expect(a).toEqual(b);
    expect(a.length).toBe(10);
    expect(a[9]!.year).toBeGreaterThan(a[0]!.year);
  });
});
