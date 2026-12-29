import type { LiveAnimalSample } from '../render/speciesOverlay';

interface AnimalInspectorProps {
  animal: LiveAnimalSample;
  onClose: () => void;
  onFlyTo: (lat: number, lng: number) => void;
}

export function AnimalInspector({ animal, onClose, onFlyTo }: AnimalInspectorProps) {
  const trendPts = [0.72, 0.78, 0.85, 0.9, 0.95, 1.0].map((m, i) => {
    const val = animal.extinct ? Math.max(0, 1 - i * 0.2) : m;
    return `${(i / 5) * 200},${44 - Math.round(val * 34)}`;
  });

  return (
    <aside className="inspector-panel" aria-label="Animal inspector">
      <div className="panel-header">
        <div>
          <h3>{animal.name}</h3>
          <span className="panel-sub">
            {animal.habitat.toUpperCase()} · {animal.extinct ? 'EXTINCT' : 'ACTIVE'}
          </span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-actions">
        <button type="button" className="btn active" onClick={() => onFlyTo(animal.lat, animal.lng)}>
          Go to Animal
        </button>
      </div>

      <div className="panel-section">
        <div className="section-label">Live status</div>
        <div className="kv-row"><span>Action</span><strong>{animal.behavior}</strong></div>
        <div className="kv-row"><span>Age</span><strong>{animal.ageYears} yrs</strong></div>
        <div className="kv-row"><span>Hunger</span><strong>{animal.hunger}%</strong></div>
        <div className="kv-row"><span>Speed</span><strong>{animal.speed} m/s</strong></div>
        <div className="kv-row"><span>Global Pop.</span><strong>{animal.population.toLocaleString()}</strong></div>
      </div>

      <div className="panel-section">
        <div className="section-label">Population trend</div>
        <svg width="100%" height="50" viewBox="0 0 210 50" className="sparkline">
          <polyline
            fill="none"
            stroke={animal.extinct ? '#e26a6a' : '#5cc796'}
            strokeWidth="2.2"
            points={trendPts.join(' ')}
          />
        </svg>
      </div>
    </aside>
  );
}
