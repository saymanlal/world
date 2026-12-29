import { useState } from 'react';
import { formatYear, type MacroSnapshot } from '../sim/types';
import type { ActiveVehicle } from '../sim/transport';
import type { LiveAnimalSample } from '../render/speciesOverlay';
import type { MapLayerMode } from '../render/macroLayers';
import type { VisiblePersonSample } from '../render/microOverlay';

interface MonitorConsoleProps {
  snapshot: MacroSnapshot;
  vehicles: ActiveVehicle[];
  animals: LiveAnimalSample[];
  people: VisiblePersonSample[];
  fps: number;
  qualityTier: string;
  mapLayer: MapLayerMode;
  onChangeLayer: (mode: MapLayerMode) => void;
  onClose: () => void;
  onFlyTo: (lat: number, lng: number, zoom: number) => void;
  onSelectPerson: (settlementId: number, personId: number, follow: boolean) => void;
  onSelectVehicle: (v: ActiveVehicle) => void;
  onSelectAnimal: (a: LiveAnimalSample) => void;
}

const LAYERS: { id: MapLayerMode; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'population', label: 'Pop' },
  { id: 'disease', label: 'Disease' },
  { id: 'climate', label: 'Climate' },
  { id: 'religion', label: 'Religion' },
  { id: 'language', label: 'Language' },
  { id: 'trade', label: 'Trade' },
  { id: 'borders', label: 'Borders' },
];

type TabId = 'cities' | 'people' | 'species' | 'vehicles' | 'events';

export function MonitorConsole({
  snapshot,
  vehicles,
  animals,
  people,
  fps,
  qualityTier,
  mapLayer,
  onChangeLayer,
  onClose,
  onFlyTo,
  onSelectPerson,
  onSelectVehicle,
  onSelectAnimal,
}: MonitorConsoleProps) {
  const [tab, setTab] = useState<TabId>('cities');
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();

  const totalPop = snapshot.stats.totalPopulation;
  const estBirths = Math.max(1, Math.round(totalPop * 0.032));
  const estDeaths = Math.max(1, Math.round(totalPop * (0.025 + snapshot.stats.activePlagues * 0.004)));

  const alerts = snapshot.settlements
    .filter((s) => s.diseaseYears > 0 || s.warYears > 0 || s.droughtYears > 0)
    .slice(0, 6);

  // Simple population chart from largest settlement history
  const hist = snapshot.settlements[0]?.history ?? [];
  const maxH = Math.max(10, ...hist.map((h) => h.pop));
  const chartPts = hist
    .map((h, i) => `${hist.length > 1 ? (i / (hist.length - 1)) * 240 : 120},${42 - Math.round((h.pop / maxH) * 34)}`)
    .join(' ');

  return (
    <aside className="inspector-panel left monitor-panel" aria-label="Monitoring console">
      <div className="panel-header">
        <div>
          <h3>Monitor Console</h3>
          <span className="panel-sub">{fps} FPS · Quality: {qualityTier}</span>
        </div>
        <button type="button" className="btn" onClick={onClose}>✕</button>
      </div>

      <div className="panel-section">
        <div className="monitor-kpis">
          <div><span>Pop</span><strong>{totalPop.toLocaleString()}</strong></div>
          <div><span>Species</span><strong>{snapshot.species.filter((s) => !s.extinct).length}</strong></div>
          <div><span>Cities</span><strong>{snapshot.stats.settlementCount}</strong></div>
          <div><span>Vehicles</span><strong>{vehicles.length}</strong></div>
          <div><span>Births/y</span><strong>+{estBirths.toLocaleString()}</strong></div>
          <div><span>Deaths/y</span><strong>-{estDeaths.toLocaleString()}</strong></div>
        </div>
      </div>

      <div className="panel-section">
        <div className="section-label">Map layers</div>
        <div className="chip-wrap">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`btn ${mapLayer === l.id ? 'active' : ''}`}
              onClick={() => onChangeLayer(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {hist.length > 1 && (
        <div className="panel-section">
          <div className="section-label">Lead city pop over time</div>
          <svg width="100%" height="48" viewBox="0 0 250 48" className="sparkline">
            <polyline fill="none" stroke="#63c5da" strokeWidth="2" points={chartPts} />
          </svg>
        </div>
      )}

      {alerts.length > 0 && (
        <div className="panel-section">
          <div className="section-label">Active alerts ({alerts.length})</div>
          <div className="chip-wrap">
            {alerts.map((a) => (
              <button
                key={a.id}
                type="button"
                className="chip danger"
                onClick={() => onFlyTo(a.lat, a.lng, 12.8)}
              >
                {a.name}: {a.diseaseYears > 0 ? 'Plague' : a.warYears > 0 ? 'War' : 'Drought'}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="panel-section">
        <div className="chip-wrap">
          {(['cities', 'people', 'species', 'vehicles', 'events'] as TabId[]).map((t) => (
            <button key={t} type="button" className={`btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <input
          type="text"
          className="time-input"
          style={{ width: '100%' }}
          placeholder={`Filter ${tab}…`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        {tab === 'cities' &&
          snapshot.settlements
            .filter((s) => !query || s.name.toLowerCase().includes(query))
            .slice(0, 14)
            .map((s) => (
              <div key={s.id} className="event-item">
                <div className="kv-row">
                  <strong>{s.name}</strong>
                  <span>{s.population.toLocaleString()}</span>
                </div>
                <div className="panel-actions">
                  <button type="button" className="btn" onClick={() => onFlyTo(s.lat, s.lng, 13.6)}>Go to</button>
                </div>
              </div>
            ))}

        {tab === 'people' &&
          people
            .filter((p) => !query || p.name.toLowerCase().includes(query) || p.job.toLowerCase().includes(query))
            .slice(0, 14)
            .map((p) => (
              <div key={`${p.settlementId}-${p.personId}`} className="event-item">
                <div className="kv-row"><strong>{p.name}</strong><span>{p.activity}</span></div>
                <div className="panel-actions">
                  <button type="button" className="btn" onClick={() => onSelectPerson(p.settlementId, p.personId, false)}>Go to</button>
                  <button type="button" className="btn active" onClick={() => onSelectPerson(p.settlementId, p.personId, true)}>Follow</button>
                </div>
              </div>
            ))}

        {tab === 'species' &&
          (animals.length > 0 ? animals : snapshot.species.slice(0, 26).map((sp, i) => ({
            id: i + 1, speciesId: sp.id, name: sp.name, habitat: 'world', ageYears: 4, hunger: 40,
            behavior: 'herd' as const, speed: 4, lat: 20, lng: 20, population: sp.population, extinct: sp.extinct,
          })))
            .filter((a) => !query || a.name.toLowerCase().includes(query))
            .slice(0, 18)
            .map((a) => (
              <div key={a.id} className="event-item">
                <div className="kv-row"><strong>{a.name}</strong><span>{a.population.toLocaleString()}</span></div>
                <div className="panel-actions">
                  <button type="button" className="btn" onClick={() => onSelectAnimal(a)}>Inspect</button>
                  <button type="button" className="btn" onClick={() => onFlyTo(a.lat, a.lng, 14.2)}>Go to</button>
                </div>
              </div>
            ))}

        {tab === 'vehicles' &&
          vehicles
            .filter((v) => !query || v.mode.includes(query) || v.originName.toLowerCase().includes(query))
            .slice(0, 14)
            .map((v) => (
              <div key={v.id} className="event-item">
                <div className="kv-row"><strong>{v.mode.toUpperCase()} #{v.id}</strong><span>{v.phase}</span></div>
                <span className="event-detail">{v.originName} → {v.destName}</span>
                <div className="panel-actions">
                  <button type="button" className="btn" onClick={() => onSelectVehicle(v)}>Inspect</button>
                  <button type="button" className="btn" onClick={() => onFlyTo(v.lat, v.lng, 7.2)}>Go to</button>
                </div>
              </div>
            ))}

        {tab === 'events' &&
          snapshot.events
            .slice()
            .reverse()
            .filter((ev) => !query || ev.title.toLowerCase().includes(query))
            .slice(0, 14)
            .map((ev) => (
              <button key={ev.id} type="button" className="event-item" onClick={() => onFlyTo(ev.lat, ev.lng, 12.6)}>
                <span className="event-year">{formatYear(ev.year)} · {ev.kind}</span>
                <span className="event-title">{ev.title}</span>
              </button>
            ))}
      </div>
    </aside>
  );
}
