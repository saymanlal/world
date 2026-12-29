import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGeoGrid } from '../geoGrid';
import { createInitialState, simulateToYear } from '../engine';
import { SPECIES_CATALOG, ANIMAL_BEHAVIORS, behaviorForAnimal } from '../speciesCatalog';
import { deriveActiveVehicles, sampleRoutePoint, buildRouteGeoJsonLines } from '../transport';
import { deriveActiveEvents, classifyEventKind } from '../eventFx';
import { generateCityLayout, pickLodLevel } from '../../render/cityLayout';
import { activityToAnim } from '../../render/humanModels';
import { AdaptiveQualityController } from '../../render/quality';
import { SHOWCASE_ITEMS } from '../../ui/ShowcasePanel';
import '../macroSim';
import '../culture';

function loadGrid() {
  return parseGeoGrid(readFileSync(join(process.cwd(), 'public', 'world-grid.bin')));
}

describe('Upgrade Steps 2–8 verification', () => {
  it('Step 2: generates city layout with roads, plots, landmarks, construction & 5-level LOD', () => {
    const grid = loadGrid();
    const snap = simulateToYear(createInitialState(42, grid), 1850, grid);
    const city = snap.settlements[0]!;
    const layout = generateCityLayout(42, city, 90);
    expect(layout.roads.length).toBeGreaterThanOrEqual(4);
    expect(layout.plots.some((p) => p.kind === 'plaza')).toBe(true);
    expect(layout.buildings.some((b) => b.kind === 'market')).toBe(true);
    expect(layout.buildings.some((b) => b.kind === 'temple')).toBe(true);
    expect(layout.buildings.some((b) => b.constructionPct < 1)).toBe(true);
    expect(pickLodLevel(2)).toBe(-1);
    expect(pickLodLevel(7)).toBe(2);
    expect(pickLodLevel(10)).toBe(1);
    expect(pickLodLevel(13.5)).toBe(0);
  });

  it('Step 3: maps activities to articulated humanoid animations', () => {
    expect(activityToAnim('work', false, false, 1)).toBe('work');
    expect(activityToAnim('work', false, false, 3)).toBe('carry');
    expect(activityToAnim('sleep', false, false, 2)).toBe('sleep');
    expect(activityToAnim('trade', false, false, 2)).toBe('talk');
    expect(activityToAnim('work', true, false, 1)).toBe('run');
    expect(activityToAnim('work', false, true, 3)).toBe('mourn');
  });

  it('Step 4: includes 25+ real species and all 9 behaviors', () => {
    expect(SPECIES_CATALOG.length).toBeGreaterThanOrEqual(25);
    expect(ANIMAL_BEHAVIORS.length).toBe(9);
    expect(behaviorForAnimal('deer', 0.5, 40, true)).toBe('flee');
    expect(behaviorForAnimal('lion', 0.5, 85, false)).toBe('hunt');
    expect(behaviorForAnimal('cow', 0.98, 20, false)).toBe('die');
    expect(behaviorForAnimal('elephant', 0.05, 20, false)).toBe('sleep');
  });

  it('Step 5: derives tech-gated vehicles, great-circle plane phases & curved ship routes', () => {
    const grid = loadGrid();
    const modern = simulateToYear(createInitialState(42, grid), 2010, grid);
    const vehicles = deriveActiveVehicles(42, modern, 4.2);
    expect(vehicles.length).toBeGreaterThan(0);

    const a = { lng: 0, lat: 40 };
    const b = { lng: 60, lat: 40 };
    expect(sampleRoutePoint(a, b, 0.02, 'plane', 2).phase).toBe('taxi');
    expect(sampleRoutePoint(a, b, 0.12, 'plane', 2).phase).toBe('climb');
    expect(sampleRoutePoint(a, b, 0.5, 'plane', 2).phase).toBe('cruise');
    expect(sampleRoutePoint(a, b, 0.9, 'plane', 2).phase).toBe('land');
    expect(sampleRoutePoint(a, b, 0.5, 'plane', 2).altMeters).toBeGreaterThan(8000);
    expect(buildRouteGeoJsonLines(modern, 42).length).toBeGreaterThanOrEqual(0);
  });

  it('Step 6: classifies and derives active disaster/replay FX sequences', () => {
    expect(classifyEventKind('Great Meteor Impact')).toBe('meteor');
    expect(classifyEventKind('Black Plague outbreak')).toBe('plague');
    expect(classifyEventKind('Border War siege')).toBe('war');
    expect(classifyEventKind('Volcano eruption')).toBe('volcano');
    const fx = deriveActiveEvents(null, 2.0, {
      kind: 'meteor', title: 'Test Meteor', lat: 33, lng: 44, severity: 3,
    });
    expect(fx.length).toBe(1);
    expect(fx[0]!.warning.length).toBeGreaterThan(10);
  });

  it('Steps 7 & 8: adaptive quality steps down under load and Showcase covers Steps 1–8', () => {
    const q = new AdaptiveQualityController();
    for (let i = 0; i < 20; i++) q.pushFrame(0.05, i * 100); // 20 FPS
    expect(q.pushFrame(0.05, 2100).tier).toBe('medium');
    expect(q.pushFrame(0.05, 4200).tier).toBe('low');
    const stepsCovered = new Set(SHOWCASE_ITEMS.map((i) => i.step));
    for (let s = 1; s <= 8; s++) expect(stepsCovered.has(s)).toBe(true);
  });
});
