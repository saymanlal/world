import { deriveConversation, deriveThought } from '../sim/grammar';
import { derivePersonAtTime } from '../sim/people';
import type { MacroSnapshot } from '../sim/types';

interface PersonInspectorProps {
  snapshot: MacroSnapshot;
  seed: number;
  yearFraction: number;
  settlementId: number;
  personLocalId: number;
  isFollowing: boolean;
  onClose: () => void;
  onToggleFollow: () => void;
  onTraceBloodline: (settlementId: number, personLocalId: number) => void;
  onSelectNeighbor: (localId: number) => void;
}

export function PersonInspector({
  snapshot,
  seed,
  yearFraction,
  settlementId,
  personLocalId,
  isFollowing,
  onClose,
  onToggleFollow,
  onTraceBloodline,
  onSelectNeighbor,
}: PersonInspectorProps) {
  const settlement = snapshot.settlements.find((s) => s.id === settlementId);
  if (!settlement) return null;

  const lang = snapshot.languages.find((l) => l.id === settlement.languageId);
  const rel = snapshot.religions.find((r) => r.id === settlement.religionId);
  const person = derivePersonAtTime(seed, settlement, lang, rel, personLocalId, snapshot.year, yearFraction);
  const neighborLocalId = personLocalId === 1 ? 2 : personLocalId - 1;
  const partner = derivePersonAtTime(seed, settlement, lang, rel, neighborLocalId, snapshot.year, yearFraction);
  const thought = deriveThought(seed, person, settlement, snapshot.year, yearFraction);
  const conversation = deriveConversation(seed, person, partner, settlement, snapshot.year, yearFraction);

  const traits: [string, number][] = [
    ['Openness', person.personality.openness],
    ['Conscientious', person.personality.conscientiousness],
    ['Extraversion', person.personality.extraversion],
    ['Agreeable', person.personality.agreeableness],
    ['Neuroticism', person.personality.neuroticism],
  ];

  return (
    <aside className="inspector-panel" aria-label="Person inspector">
      <div className="panel-header">
        <div>
          <h3>{person.name}</h3>
          <span className="panel-sub">
            {person.age}y · {person.sex} · {person.job} · {settlement.name}
          </span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-actions">
        <button
          type="button"
          className={`btn ${isFollowing ? 'active' : ''}`}
          onClick={onToggleFollow}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onTraceBloodline(settlementId, personLocalId)}
        >
          Trace Bloodline
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onSelectNeighbor(neighborLocalId)}
        >
          Visit {partner.name}
        </button>
      </div>

      <div className="panel-section">
        <div className="section-label">Current thought · {person.activity} · {person.mood}</div>
        <p className="thought-quote">“{thought}”</p>
      </div>

      <div className="panel-section">
        <div className="section-label">Live conversation with {partner.name}</div>
        <div className="conv-list">
          {conversation.map((turn, idx) => (
            <div key={idx} className="conv-turn">
              <strong>{turn.speakerName}:</strong> {turn.text}
            </div>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <div className="section-label">Personality</div>
        {traits.map(([label, val]) => (
          <div key={label} className="bar-row">
            <span>{label}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${val}%` }} />
            </div>
            <span className="bar-val">{val}</span>
          </div>
        ))}
      </div>

      <div className="panel-section">
        <div className="section-label">Family &amp; belief</div>
        <div className="kv-row"><span>Belief</span><strong>{person.belief}</strong></div>
        <div className="kv-row"><span>Language</span><strong>{lang?.name ?? 'Local'}</strong></div>
        <div className="kv-row"><span>Parents</span><strong>{person.parentIds.length || 'Elder line'}</strong></div>
        <div className="kv-row"><span>Spouse</span><strong>{person.spouseId ? `#${person.spouseId}` : 'None'}</strong></div>
        <div className="kv-row"><span>Children</span><strong>{person.childIds.length}</strong></div>
      </div>

      <div className="panel-section">
        <div className="section-label">Life story</div>
        <ul className="memory-list">
          {person.memories.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
