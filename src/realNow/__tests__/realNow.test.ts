import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeBaseEarthMode, formatUpdatedTime } from '../layerStatus';
import { filterRealCities, REAL_CITY_PRESETS } from '../realNowCities';

describe('Real Now Step 1 helpers', () => {
  it('describes all base earth modes honestly', () => {
    const g = describeBaseEarthMode('google-3d', null);
    expect(g.label).toContain('Google Photorealistic 3D Tiles');
    expect(g.source).toContain('Cesium ion');

    const fb = describeBaseEarthMode('ion-terrain-osm', 'Quota exhausted');
    expect(fb.label).toContain('Fallback');
    expect(fb.reason).toBe('Quota exhausted');

    const open = describeBaseEarthMode('open-satellite', 'Missing token');
    expect(open.source).toContain('Esri World Imagery');
  });

  it('filters real city presets and handles updated timestamps', () => {
    expect(REAL_CITY_PRESETS.length).toBeGreaterThanOrEqual(10);
    expect(filterRealCities('tokyo').map((c) => c.id)).toEqual(['tokyo']);
    expect(filterRealCities('japan').map((c) => c.id)).toEqual(['tokyo']);
    expect(filterRealCities('zzzz').length).toBe(0);
    expect(formatUpdatedTime(null)).toBe('Not updated');
    expect(formatUpdatedTime('invalid')).toBe('Not updated');
    expect(formatUpdatedTime('2026-12-29T19:00:00Z')).not.toBe('Not updated');
  });

  it('keeps CesiumJS lazy-loaded only in Real Now (not statically imported in App)', () => {
    const appSrc = readFileSync(join(process.cwd(), 'src', 'ui', 'App.tsx')).toString();
    expect(appSrc).not.toMatch(/from\s+['"]cesium['"]/);
    expect(appSrc).toContain("import('../realNow/RealNowView')");
  });
});
