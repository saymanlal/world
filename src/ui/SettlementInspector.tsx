import { formatYear, type MacroSnapshot } from '../sim/types';
import { TECH_BY_ID } from '../sim/techGraph';

interface SettlementInspectorProps {
  snapshot: MacroSnapshot;
  settlementId: number;
  onClose: () => void;
  onFlyTo: (lat: number, lng: number) => void;
  onInspectPerson: (settlementId: number, personLocalId: number) => void;
}

export function SettlementInspector({
  snapshot,
  settlementId,
  onClose,
  onFlyTo,
  onInspectPerson,
}: SettlementInspectorProps) {
  const s = snapshot.settlements.find((x) => x.id === settlementId);
  if (!s) return null;

  const lang = snapshot.languages.find((l) => l.id === s.languageId);
  const rel = snapshot.religions.find((r) => r.id === s.religionId);

  const hist = s.history;
  const maxPop = Math.max(10, ...hist.map((h) => h.pop));
  const points = hist
    .map((h, i) => {
      const x = hist.length > 1 ? (i / (hist.length - 1)) * 220 : 110;
      const y = 46 - Math.round((h.pop / maxPop) * 40);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <aside className="inspector-panel" aria-label="Settlement inspector">
      <div className="panel-header">
        <div>
          <h3>{s.name}</h3>
          <span className="panel-sub">
            {s.tier.toUpperCase()} · {s.region} · Est. {formatYear(s.foundedYear)}
          </span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-actions">
        <button type="button" className="btn active" onClick={() => onFlyTo(s.lat, s.lng)}>
          Zoom Street View
        </button>
        <button type="button" className="btn" onClick={() => onInspectPerson(s.id, 1)}>
          Meet Resident
        </button>
      </div>

      <div className="panel-section">
        <div className="section-label">Demographics &amp; economy</div>
        <div className="kv-row"><span>Population</span><strong>{s.population.toLocaleString()}</strong></div>
        <div className="kv-row"><span>Food / Capacity</span><strong>{s.food.toLocaleString()} / {s.foodCapacity.toLocaleString()}</strong></div>
        <div className="kv-row"><span>Wealth &amp; Trade</span><strong>{s.wealth} · {s.coinage ? 'Coinage' : 'Barter'}</strong></div>
        <div className="kv-row"><span>Schools</span><strong>{s.schools}</strong></div>
        <div className="kv-row"><span>Language</span><strong>{lang?.name ?? 'Unknown'}</strong></div>
        <div className="kv-row"><span>Religion</span><strong>{rel?.name ?? 'Local'}</strong></div>
        {(s.diseaseYears > 0 || s.warYears > 0 || s.droughtYears > 0) && (
          <div className="alert-chips">
            {s.diseaseYears > 0 && <span className="chip danger">Disease ({s.diseaseYears}y)</span>}
            {s.warYears > 0 && <span className="chip danger">War ({s.warYears}y)</span>}
            {s.droughtYears > 0 && <span className="chip warn">Drought ({s.droughtYears}y)</span>}
          </div>
        )}
      </div>

      {hist.length > 1 && (
        <div className="panel-section">
          <div className="section-label">Population history</div>
          <svg width="100%" height="54" viewBox="0 0 220 50" className="sparkline">
            <polyline fill="none" stroke="#63c5da" strokeWidth="2" points={points} />
          </svg>
        </div>
      )}

      <div className="panel-section">
        <div className="section-label">Technologies ({s.techIds.length})</div>
        <div className="chip-wrap">
          {s.techIds.map((id) => (
            <span key={id} className="chip">
              {TECH_BY_ID[id]?.name ?? id}
            </span>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <div className="section-label">Trade links ({s.tradePartnerIds.length})</div>
        <div className="chip-wrap">
          {s.tradePartnerIds.length === 0 ? (
            <span className="panel-sub">Local exchange only</span>
          ) : (
            s.tradePartnerIds.map((pid) => {
              const p = snapshot.settlements.find((x) => x.id === pid);
              return p ? (
                <span key={pid} className="chip">
                  {p.name}
                </span>
              ) : null;
            })
          )}
        </div>
      </div>
    </aside>
  );
}
