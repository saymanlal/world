import { describe, expect, it } from 'vitest';
import {
  AWS_TERRAIN_TILES,
  OPENFREEMAP_TILEJSON,
  PRESENT_DAY_LAYER_IDS,
  buildTerraStyle,
} from '../mapStyle';

describe('buildTerraStyle', () => {
  it('configures globe projection, OpenFreeMap, and AWS terrarium terrain', () => {
    const style = buildTerraStyle(false);
    expect(style.projection).toEqual({ type: 'globe' });
    expect(style.terrain?.source).toBe('terrain');
    expect(style.sources.openmaptiles).toMatchObject({
      type: 'vector',
      url: OPENFREEMAP_TILEJSON,
    });
    expect(style.sources.terrain).toMatchObject({
      type: 'raster-dem',
      encoding: 'terrarium',
      tiles: [AWS_TERRAIN_TILES],
    });
  });

  it('hides modern roads, buildings, and labels by default', () => {
    const style = buildTerraStyle(false);
    for (const id of PRESENT_DAY_LAYER_IDS) {
      const layer = style.layers.find((l) => l.id === id);
      expect(layer).toBeDefined();
      expect((layer?.layout as { visibility?: string } | undefined)?.visibility).toBe('none');
    }
  });

  it('shows modern layers when presentDay is true', () => {
    const style = buildTerraStyle(true);
    for (const id of PRESENT_DAY_LAYER_IDS) {
      const layer = style.layers.find((l) => l.id === id);
      expect((layer?.layout as { visibility?: string } | undefined)?.visibility).toBe('visible');
    }
  });
});
