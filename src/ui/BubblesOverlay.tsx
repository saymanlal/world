import { useMemo } from 'react';
import { deriveThought } from '../sim/grammar';
import { derivePersonAtTime } from '../sim/people';
import type { MacroSnapshot, SettlementState } from '../sim/types';
import type { CameraTarget } from '../state/store';

interface BubblesOverlayProps {
  snapshot: MacroSnapshot | null;
  seed: number;
  yearFraction: number;
  camera: CameraTarget;
  microVisible: boolean;
  onSelectPerson: (settlementId: number, personLocalId: number) => void;
}

const BUBBLE_OFFSETS = [
  { x: -190, y: -120 },
  { x: 140, y: -110 },
  { x: -60, y: -165 },
  { x: -240, y: 10 },
  { x: 185, y: 20 },
  { x: -95, y: 70 },
  { x: 85, y: 80 },
  { x: 0, y: -35 },
];

export function BubblesOverlay({
  snapshot,
  seed,
  yearFraction,
  camera,
  microVisible,
  onSelectPerson,
}: BubblesOverlayProps) {
  const bubbles = useMemo(() => {
    if (!snapshot || !microVisible || camera.zoom < 6.5 || snapshot.settlements.length === 0) {
      return [];
    }
    // Nearest settlement to camera
    let nearest: SettlementState | null = null;
    let bestD = Infinity;
    for (const s of snapshot.settlements) {
      const dl = s.lat - camera.lat;
      const dn = s.lng - camera.lng;
      const d = dl * dl + dn * dn;
      if (d < bestD) {
        bestD = d;
        nearest = s;
      }
    }
    if (!nearest || bestD > 36) return [];

    const lang = snapshot.languages.find((l) => l.id === nearest!.languageId);
    const rel = snapshot.religions.find((r) => r.id === nearest!.religionId);
    const count = Math.min(8, Math.max(3, Math.floor(nearest.population / 15)));
    const items = [];
    for (let i = 0; i < count; i++) {
      const p = derivePersonAtTime(seed, nearest, lang, rel, i + 1, snapshot.year, yearFraction);
      const text = deriveThought(seed, p, nearest, snapshot.year, yearFraction);
      items.push({
        key: `${nearest.id}-${i + 1}`,
        settlementId: nearest.id,
        localId: i + 1,
        name: p.name,
        job: p.job,
        activity: p.activity,
        text,
        offset: BUBBLE_OFFSETS[i]!,
      });
    }
    return items;
  }, [snapshot, seed, yearFraction, camera.lat, camera.lng, camera.zoom, microVisible]);

  if (bubbles.length === 0) return null;

  return (
    <div className="bubbles-layer" aria-label="Nearby thoughts and speech">
      {bubbles.map((b) => (
        <button
          key={b.key}
          type="button"
          className="speech-bubble"
          style={{
            transform: `translate(calc(-50% + ${b.offset.x}px), calc(-50% + ${b.offset.y}px))`,
          }}
          onClick={() => onSelectPerson(b.settlementId, b.localId)}
        >
          <span className="bubble-head">
            <strong>{b.name}</strong> · {b.job}
          </span>
          <span className="bubble-text">“{b.text}”</span>
        </button>
      ))}
    </div>
  );
}
