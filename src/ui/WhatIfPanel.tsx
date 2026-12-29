import { useState } from 'react';
import { formatYear, type InterventionType, type MacroSnapshot, type SimIntervention } from '../sim/types';

interface WhatIfPanelProps {
  currentYear: number;
  currentLat: number;
  currentLng: number;
  interventions: SimIntervention[];
  compareActive: boolean;
  compareSnapshot: MacroSnapshot | null;
  baseSnapshot: MacroSnapshot | null;
  splitRatio: number;
  onClose: () => void;
  onApply: (items: SimIntervention[]) => void;
  onForkCompare: (items: SimIntervention[]) => void;
  onExitCompare: () => void;
  onSplitChange: (ratio: number) => void;
}

const TYPES: { id: InterventionType; label: string }[] = [
  { id: 'early_electricity', label: 'Early Electricity' },
  { id: 'plague', label: 'Major Plague' },
  { id: 'drought', label: 'Mega-Drought' },
  { id: 'meteor', label: 'Meteor Impact' },
  { id: 'prophet', label: 'New Prophet' },
];

export function WhatIfPanel({
  currentYear,
  currentLat,
  currentLng,
  interventions,
  compareActive,
  compareSnapshot,
  baseSnapshot,
  splitRatio,
  onClose,
  onApply,
  onForkCompare,
  onExitCompare,
  onSplitChange,
}: WhatIfPanelProps) {
  const [type, setType] = useState<InterventionType>('early_electricity');
  const [year, setYear] = useState<number>(Math.max(-9900, currentYear - 200));
  const [severity, setSeverity] = useState<number>(2);
  const [label, setLabel] = useState<string>('');

  const addIntervention = (forkOnly: boolean) => {
    const iv: SimIntervention = {
      id: `iv_${type}_${year}_${Math.round(currentLat)}_${Math.round(currentLng)}`,
      year,
      type,
      lat: Number(currentLat.toFixed(1)),
      lng: Number(currentLng.toFixed(1)),
      label: label.trim() || TYPES.find((t) => t.id === type)?.label || type,
      severity,
    };
    const next = [...interventions, iv];
    if (forkOnly) {
      onForkCompare(next);
    } else {
      onApply(next);
    }
    setLabel('');
  };

  return (
    <aside className="inspector-panel" aria-label="What If timeline editor">
      <div className="panel-header">
        <div>
          <h3>What If Studio</h3>
          <span className="panel-sub">Drop events &amp; compare forked timelines</span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-section">
        <label className="section-label" htmlFor="wi-type">Event type</label>
        <select
          id="wi-type"
          className="time-select"
          value={type}
          onChange={(e) => setType(e.target.value as InterventionType)}
        >
          {TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>

        <div className="kv-row">
          <label htmlFor="wi-year">Year (-10000..2500)</label>
          <input
            id="wi-year"
            type="number"
            className="time-input"
            min={-10000}
            max={2500}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
        </div>

        <div className="kv-row">
          <label htmlFor="wi-sev">Severity ({severity})</label>
          <input
            id="wi-sev"
            type="range"
            min={1}
            max={3}
            value={severity}
            onChange={(e) => setSeverity(Number(e.target.value))}
          />
        </div>

        <input
          type="text"
          className="time-input"
          style={{ width: '100%' }}
          placeholder="Custom label (optional)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />

        <div className="panel-actions">
          <button type="button" className="btn active" onClick={() => addIntervention(true)}>
            Fork &amp; Compare
          </button>
          <button type="button" className="btn" onClick={() => addIntervention(false)}>
            Apply Here
          </button>
        </div>
      </div>

      {compareActive && baseSnapshot && compareSnapshot && (
        <div className="panel-section">
          <div className="section-label">Split timeline comparison</div>
          <input
            type="range"
            min={10}
            max={90}
            value={Math.round(splitRatio * 100)}
            onChange={(e) => onSplitChange(Number(e.target.value) / 100)}
            className="time-scrubber"
          />
          <div className="kv-row">
            <span>Base Pop</span>
            <strong>{baseSnapshot.stats.totalPopulation.toLocaleString()}</strong>
          </div>
          <div className="kv-row">
            <span>Fork Pop</span>
            <strong>{compareSnapshot.stats.totalPopulation.toLocaleString()}</strong>
          </div>
          <div className="kv-row">
            <span>Delta</span>
            <strong>
              {(compareSnapshot.stats.totalPopulation - baseSnapshot.stats.totalPopulation).toLocaleString()}
            </strong>
          </div>
          <div className="kv-row">
            <span>Techs (Base / Fork)</span>
            <strong>
              {baseSnapshot.stats.globalTechCount} / {compareSnapshot.stats.globalTechCount}
            </strong>
          </div>
          <button type="button" className="btn" onClick={onExitCompare}>
            Exit Compare
          </button>
        </div>
      )}

      <div className="panel-section">
        <div className="section-label">Active interventions ({interventions.length})</div>
        {interventions.length === 0 ? (
          <span className="panel-sub">Baseline history (no interventions yet)</span>
        ) : (
          interventions.map((iv) => (
            <div key={iv.id} className="event-item">
              <span className="event-year">{formatYear(iv.year)} · {iv.type}</span>
              <span className="event-title">{iv.label}</span>
              <button
                type="button"
                className="btn"
                onClick={() => onApply(interventions.filter((x) => x.id !== iv.id))}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
