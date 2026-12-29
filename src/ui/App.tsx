import { useState } from 'react';
import { GlobeView } from '../render/GlobeView';
import { TimeBar } from './TimeBar';
import { SPEED_OPTIONS } from '../state/simClient';
import { useSimLoop } from '../state/useSimLoop';
import { CAMERA_PRESETS, useAppStore, type CameraTarget } from '../state/store';
import { MIN_YEAR } from '../sim/types';

export function App() {
  const [flyTarget, setFlyTarget] = useState<CameraTarget | null>(null);
  const sim = useSimLoop();

  const camera = useAppStore((s) => s.camera);
  const presentDay = useAppStore((s) => s.presentDay);
  const mapReady = useAppStore((s) => s.mapReady);
  const mapError = useAppStore((s) => s.mapError);
  const snapshot = useAppStore((s) => s.snapshot);
  const simReady = useAppStore((s) => s.simReady);
  const playing = useAppStore((s) => s.playing);
  const reverse = useAppStore((s) => s.reverse);
  const speedId = useAppStore((s) => s.speedId);
  const yearFraction = useAppStore((s) => s.yearFraction);

  const setPresentDay = useAppStore((s) => s.setPresentDay);
  const setPlaying = useAppStore((s) => s.setPlaying);
  const setReverse = useAppStore((s) => s.setReverse);
  const setSpeedId = useAppStore((s) => s.setSpeedId);

  const activeSpeed = SPEED_OPTIONS.find((s) => s.id === speedId) ?? SPEED_OPTIONS[6]!;

  return (
    <main className="app-shell">
      <GlobeView flyTarget={flyTarget} />

      <header className="hud-top">
        <div className="hud-group">
          <span className="brand-title">Terra Live</span>
          <span className="brand-sub">{simReady ? 'Deterministic Engine' : 'Initializing…'}</span>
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

      <TimeBar
        year={snapshot?.year ?? MIN_YEAR}
        yearFraction={yearFraction}
        playing={playing}
        reverse={reverse}
        speedId={speedId}
        microVisible={activeSpeed.microVisible}
        population={snapshot?.stats.totalPopulation ?? 0}
        settlementCount={snapshot?.stats.settlementCount ?? 0}
        onTogglePlay={() => setPlaying(!playing)}
        onToggleReverse={() => setReverse(!reverse)}
        onStep={sim.stepYears}
        onJumpToYear={sim.jumpToYear}
        onSelectSpeed={setSpeedId}
      />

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
          rel="noreferrer">
          AWS Terrain Tiles
        </a>
      </footer>
    </main>
  );
}

