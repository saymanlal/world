import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeBaseEarthMode, formatUpdatedTime } from '../layerStatus';
import { interpolateFlight, parseTleText } from '../liveFeeds';
import { filterRealCities, REAL_CITY_PRESETS } from '../realNowCities';
import { LiveRecordingBuffer } from '../recordingBuffer';
import { deriveStreetAgentsOnRoads } from '../streetLife';

describe('Real Now Steps 1–4', () => {
  it('describes all base earth modes honestly', () => {
    const g = describeBaseEarthMode('google-3d', null);
    expect(g.label).toContain('Google Photorealistic 3D Tiles');
    const fb = describeBaseEarthMode('ion-terrain-osm', 'Quota exhausted');
    expect(fb.label).toContain('Fallback');
    const open = describeBaseEarthMode('open-satellite', 'Missing token');
    expect(open.source).toContain('Esri World Imagery');
  });

  it('filters real city presets and handles updated timestamps', () => {
    expect(REAL_CITY_PRESETS.length).toBeGreaterThanOrEqual(10);
    expect(filterRealCities('tokyo').map((c) => c.id)).toEqual(['tokyo']);
    expect(formatUpdatedTime(null)).toBe('Not updated');
    expect(formatUpdatedTime('2026-12-29T19:00:00Z')).not.toBe('Not updated');
  });

  it('keeps CesiumJS lazy-loaded only in Real Now', () => {
    const appSrc = readFileSync(join(process.cwd(), 'src', 'ui', 'App.tsx')).toString();
    expect(appSrc).not.toMatch(/from\s+['"]cesium['"]/);
    expect(appSrc).toContain("import('../realNow/RealNowView')");
  });

  it('parses CelesTrak TLE text and interpolates flight motion', () => {
    const sample = `ISS (ZARYA)\n1 25544U 98067A   26363.50000000  .00016717  00000-0  29795-3 0  9990\n2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350368182`;
    const tles = parseTleText(sample);
    expect(tles.length).toBe(1);
    expect(tles[0]!.name).toBe('ISS (ZARYA)');

    const p0 = interpolateFlight({ hex: 'abc', callsign: 'TST1', lat: 40, lon: -74, altFt: 30000, trackDeg: 90, gsKnots: 400, category: 'A3' }, 0);
    const p1 = interpolateFlight({ hex: 'abc', callsign: 'TST1', lat: 40, lon: -74, altFt: 30000, trackDeg: 90, gsKnots: 400, category: 'A3' }, 10);
    expect(p1.lon).toBeGreaterThan(p0.lon);
  });

  it('records live frames and returns null (no data) for unrecorded timestamps', () => {
    const buf = new LiveRecordingBuffer();
    buf.record({ tsMs: 100_000, flights: [], quakes: [], weather: null });
    expect(buf.lookup(110_000)?.tsMs).toBe(100_000);
    expect(buf.lookup(900_000)).toBeNull();
  });

  it('generates anonymous simulated street agents along real OSM road geometry', () => {
    const agents = deriveStreetAgentsOnRoads(
      [{ id: 101, kind: 'road', points: [[-74.01, 40.7], [-74.00, 40.71]] }],
      12
    );
    expect(agents.length).toBeGreaterThan(0);
    expect(agents[0]!.label.toLowerCase()).toContain('simulated');
    expect(agents[0]!.conversation.length).toBe(2);
  });
});
