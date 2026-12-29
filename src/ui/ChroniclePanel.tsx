import { useState } from 'react';
import { formatYear, type ChronicleEvent, type MacroSnapshot } from '../sim/types';

interface ChroniclePanelProps {
  snapshot: MacroSnapshot;
  onClose: () => void;
  onSelectEvent: (ev: ChronicleEvent) => void;
}

const KINDS = ['all', 'tech', 'founding', 'growth', 'religion', 'language', 'war', 'disease', 'species', 'intervention'] as const;

export function ChroniclePanel({ snapshot, onClose, onSelectEvent }: ChroniclePanelProps) {
  const [filter, setFilter] = useState<string>('all');

  const items = snapshot.events
    .slice()
    .reverse()
    .filter((ev) => filter === 'all' || ev.kind === filter)
    .slice(0, 80);

  return (
    <aside className="inspector-panel left" aria-label="World chronicle">
      <div className="panel-header">
        <div>
          <h3>World Chronicle</h3>
          <span className="panel-sub">
            {snapshot.events.length} events · {snapshot.stats.globalTechCount} techs · {snapshot.stats.literacyPct}% literacy
          </span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="chip-wrap">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            className={`btn ${filter === k ? 'active' : ''}`}
            onClick={() => setFilter(k)}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="panel-section">
        {items.map((ev) => (
          <button
            key={ev.id}
            type="button"
            className="event-item"
            onClick={() => onSelectEvent(ev)}
          >
            <span className="event-year">
              {formatYear(ev.year)} · {ev.kind}
            </span>
            <span className="event-title">{ev.title}</span>
            <span className="event-detail">{ev.detail}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
