import { useState } from 'react';
import { formatYear, type ChronicleEvent, type MacroSnapshot } from '../sim/types';
import { derivePersonAtTime } from '../sim/people';

interface SearchPanelProps {
  snapshot: MacroSnapshot;
  seed: number;
  yearFraction: number;
  onClose: () => void;
  onSelectSettlement: (id: number) => void;
  onSelectPerson: (settlementId: number, localId: number) => void;
  onSelectEvent: (ev: ChronicleEvent) => void;
}

export function SearchPanel({
  snapshot,
  seed,
  yearFraction,
  onClose,
  onSelectSettlement,
  onSelectPerson,
  onSelectEvent,
}: SearchPanelProps) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();

  const cities = snapshot.settlements
    .filter((s) => !query || s.name.toLowerCase().includes(query) || s.region.toLowerCase().includes(query))
    .slice(0, 10);

  const events = snapshot.events
    .filter((e) => query && (e.title.toLowerCase().includes(query) || e.detail.toLowerCase().includes(query)))
    .slice(-8)
    .reverse();

  const peopleMatches: { settlementId: number; localId: number; name: string; city: string; job: string }[] = [];
  if (query.length >= 2) {
    for (const s of snapshot.settlements.slice(0, 20)) {
      const lang = snapshot.languages.find((l) => l.id === s.languageId);
      const rel = snapshot.religions.find((r) => r.id === s.religionId);
      for (let i = 1; i <= 6; i++) {
        const p = derivePersonAtTime(seed, s, lang, rel, i, snapshot.year, yearFraction);
        if (p.name.toLowerCase().includes(query) || p.job.toLowerCase().includes(query)) {
          peopleMatches.push({
            settlementId: s.id,
            localId: i,
            name: p.name,
            city: s.name,
            job: p.job,
          });
          if (peopleMatches.length >= 8) break;
        }
      }
      if (peopleMatches.length >= 8) break;
    }
  }

  return (
    <aside className="inspector-panel left" aria-label="Search world">
      <div className="panel-header">
        <h3>Search</h3>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>
      <input
        type="text"
        className="time-input"
        style={{ width: '100%' }}
        placeholder="Cities, people, jobs, events…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus
      />

      <div className="panel-section">
        <div className="section-label">Settlements ({cities.length})</div>
        {cities.map((s) => (
          <button
            key={s.id}
            type="button"
            className="event-item"
            onClick={() => onSelectSettlement(s.id)}
          >
            <span className="event-title">{s.name}</span>
            <span className="event-detail">
              {s.region} · {s.tier} · {s.population.toLocaleString()}
            </span>
          </button>
        ))}
      </div>

      {peopleMatches.length > 0 && (
        <div className="panel-section">
          <div className="section-label">People ({peopleMatches.length})</div>
          {peopleMatches.map((p) => (
            <button
              key={`${p.settlementId}-${p.localId}`}
              type="button"
              className="event-item"
              onClick={() => onSelectPerson(p.settlementId, p.localId)}
            >
              <span className="event-title">{p.name}</span>
              <span className="event-detail">
                {p.job} in {p.city}
              </span>
            </button>
          ))}
        </div>
      )}

      {events.length > 0 && (
        <div className="panel-section">
          <div className="section-label">Events ({events.length})</div>
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              className="event-item"
              onClick={() => onSelectEvent(ev)}
            >
              <span className="event-year">{formatYear(ev.year)}</span>
              <span className="event-title">{ev.title}</span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
