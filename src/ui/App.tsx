import { useState } from 'react';
import { GlobeView } from '../render/GlobeView';
import { CAMERA_PRESETS, useAppStore, type CameraTarget } from '../state/store';

export function App() {
  const [flyTarget, setFlyTarget] = useState<CameraTarget | null>(null);
  const camera = useAppStore((s) => s.camera);
  const presentDay = useAppStore((s) => s.presentDay);
  const mapReady = useAppStore((s) => s.mapReady);
  const mapError = useAppStore((s) => s.mapError);
  const setPresentDay = useAppStore((s) => s.setPresentDay);

  return (
    <main className="app-shell">
      <GlobeView flyTarget={flyTarget} />

      <header className="hud-top">
        <div className="hud-group">
          <span className="brand-title">Terra Live</span>
          <span className="brand-sub">Natural Earth Globe</span>
        </div>

        <nav className="hud-group" aria-label="Camera presets">
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              onClick={() => setFlyTarget({ ...preset.target })}
            >
              {preset.label}
            </button>
          ))}
        </nav>

        <div className="hud-group">
          <button
            type="button"
            className={`btn ${presentDay ? 'warn-active' : ''}`}
            onClick={() => setPresentDay(!presentDay)}
            aria-pressed={presentDay}
          >
            Present day
          </button>
          {presentDay && <span className="badge-warn">Not simulated (OSM)</span>}
        </div>
      </header>

      {!mapReady && !mapError && (
        <div className="loading-banner">Loading globe &amp; terrain…</div>
      )}
      {mapError && (
        <div className="loading-banner error-banner">Map error: {mapError}</div>
      )}

      <div className="hud-coords">
        {camera.lat.toFixed(2)}° , {camera.lng.toFixed(2)}° · z{camera.zoom.toFixed(1)} · pitch{' '}
        {camera.pitch.toFixed(0)}°
      </div>

      <footer className="hud-attribution">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{' '}
        ·{' '}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
          © OpenMapTiles
        </a>{' '}
        ·{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>{' '}
        ·{' '}
        <a
          href="https://registry.opendata.aws/terrain-tiles/"
          target="_blank"
          rel="noreferrer"
        >
          AWS Terrain Tiles
        </a>
      </footer>
    </main>
  );
}
