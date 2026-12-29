import { useMemo, useState } from 'react';
import { formatUpdatedTime, type LayerStatus } from './layerStatus';
import type { LiveWeather } from './liveFeeds';
import { filterRealCities, type RealCityPreset } from './realNowCities';
import type { SelectedRealEntity } from './cesiumLiveLayers';

export interface LayerToggles {
  flights: boolean;
  quakes: boolean;
  weather: boolean;
  sats: boolean;
  street: boolean;
}

interface RealNowPanelProps {
  modeLabel: string;
  layers: LayerStatus[];
  toggles: LayerToggles;
  weather: LiveWeather | null;
  timeOffsetMin: number;
  liveReplayNote: string | null;
  selected: SelectedRealEntity | null;
  onToggle: (key: keyof LayerToggles) => void;
  onTimeOffsetChange: (minutes: number) => void;
  onSyncNow: () => void;
  onRefreshFeeds: () => void;
  onResetGlobe: () => void;
  onFlyToCity: (city: RealCityPreset) => void;
  onClearSelected: () => void;
}

export function RealNowPanel({
  modeLabel,
  layers,
  toggles,
  weather,
  timeOffsetMin,
  liveReplayNote,
  selected,
  onToggle,
  onTimeOffsetChange,
  onSyncNow,
  onRefreshFeeds,
  onResetGlobe,
  onFlyToCity,
  onClearSelected,
}: RealNowPanelProps) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('');
  const matches = useMemo(() => filterRealCities(query), [query]);

  return (
    <>
      <aside className={`inspector-panel left realnow-panel ${open ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div>
            <h3>Real Now</h3>
            <span className="panel-sub">{modeLabel}</span>
          </div>
          <button type="button" className="btn" onClick={() => setOpen(!open)}>
            {open ? '−' : '+'}
          </button>
        </div>

        {open && (
          <>
            <div className="panel-actions">
              <button type="button" className="btn" onClick={onResetGlobe}>Globe</button>
              <button type="button" className="btn" onClick={onSyncNow}>Live Now</button>
              <button type="button" className="btn" onClick={onRefreshFeeds}>Refresh Feeds</button>
            </div>

            <div className="panel-section">
              <div className="section-label">
                Time Scrub ({timeOffsetMin === 0 ? 'NOW' : `${timeOffsetMin > 0 ? '+' : ''}${timeOffsetMin} min`})
              </div>
              <input
                type="range"
                className="time-scrubber"
                min={-360}
                max={360}
                step={1}
                value={timeOffsetMin}
                onChange={(e) => onTimeOffsetChange(Number(e.target.value))}
                aria-label="Scrub Real Now time offset"
              />
              {liveReplayNote && <span className="event-year">{liveReplayNote}</span>}
              <span className="panel-sub">Moves real sun, satellites &amp; simulated street life.</span>
            </div>

            <div className="panel-section">
              <div className="section-label">Layers</div>
              <div className="chip-wrap">
                {([
                  ['flights', 'Flights'],
                  ['quakes', 'Quakes'],
                  ['weather', 'Weather'],
                  ['sats', 'Satellites'],
                  ['street', 'Street Life'],
                ] as [keyof LayerToggles, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`btn ${toggles[k] ? 'active' : ''}`}
                    onClick={() => onToggle(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {weather && toggles.weather && (
              <div className="panel-section">
                <div className="section-label">Local Weather (Open-Meteo)</div>
                <div className="kv-row"><span>Temperature</span><strong>{weather.temperatureC.toFixed(1)} °C</strong></div>
                <div className="kv-row"><span>Cloud cover</span><strong>{weather.cloudCoverPct}%</strong></div>
                <div className="kv-row"><span>Wind</span><strong>{weather.windSpeedKmh} km/h</strong></div>
              </div>
            )}

            <div className="panel-section">
              <div className="section-label">Data Layers &amp; Attribution</div>
              {layers.map((l) => (
                <div key={l.id} className="event-item">
                  <div className="kv-row">
                    <strong>{l.label}</strong>
                    <span className={`data-badge badge-${l.badge.toLowerCase().replace(' ', '-')}`}>
                      {l.badge}
                    </span>
                  </div>
                  <span className="event-detail">{l.source}</span>
                  <span className="event-year">
                    {l.state.toUpperCase()} · {formatUpdatedTime(l.updatedAt)}
                  </span>
                  {l.state !== 'active' && <span className="event-detail">{l.detail}</span>}
                </div>
              ))}
            </div>

            <div className="panel-section">
              <div className="section-label">City Search &amp; Fly-To</div>
              <input
                type="text"
                className="time-input"
                style={{ width: '100%' }}
                placeholder="Filter city or country…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="realnow-cities">
                {matches.map((city) => (
                  <button key={city.id} type="button" className="btn" onClick={() => onFlyToCity(city)}>
                    {city.name}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </aside>

      {selected && (
        <aside className="inspector-panel" aria-label="Selected Real Now entity">
          <div className="panel-header">
            <div>
              <h3>{selected.title}</h3>
              <span className="panel-sub">{selected.subtitle}</span>
            </div>
            <button type="button" className="btn" onClick={onClearSelected}>✕</button>
          </div>
          <div>
            <span className={`data-badge badge-${selected.badge.toLowerCase()}`}>{selected.badge}</span>
          </div>
          <div className="panel-section">
            {selected.details.map(([k, v]) => (
              <div key={k} className="kv-row"><span>{k}</span><strong>{v}</strong></div>
            ))}
          </div>
          {selected.conversation && (
            <div className="panel-section">
              <div className="section-label">Simulated conversation</div>
              <div className="conv-list">
                {selected.conversation.map((line, idx) => (
                  <div key={idx} className="conv-turn">{line}</div>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}
    </>
  );
}
