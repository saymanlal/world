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
  projectPoint?: (lng: number, lat: number) => { x: number; y: number } | null;
  onSelectPerson: (settlementId: number, personLocalId: number) => void;
}

const FALLBACK_OFFSETS = [
  { x: -190, y: -120 },
  { x: 140, y: -110 },
  { x: -60, y: -165 },
  { x: -240, y: 10 },
  { x: 185, y: 20 },
  { x: -95, y: 70 },
];

export function BubblesOverlay({
  snapshot,
  seed,
  yearFraction,
  camera,
  projectPoint,
  onSelectPerson,
}: BubblesOverlayProps) {
  const bubbles = useMemo(() => {
    if (!snapshot || camera.zoom < 12.2 || snapshot.settlements.length === 0) {
      return [];
    }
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
    if (!nearest || bestD > 4) return [];

    const lang = snapshot.languages.find((l) => l.id === nearest!.languageId);
    const rel = snapshot.religions.find((r) => r.id === nearest!.religionId);
    const count = Math.min(6, Math.max(3, Math.floor(nearest.population / 20)));
    const items = [];
    for (let i = 0; i < count; i++) {
      const p = derivePersonAtTime(seed, nearest, lang, rel, i + 1, snapshot.year, yearFraction);
      const text = deriveThought(seed, p, nearest, snapshot.year, yearFraction);
      const lat = nearest.lat + p.y / 111320;
      const lng = nearest.lng + p.x / (111320 * Math.max(0.2, Math.cos((nearest.lat * Math.PI) / 180)));
      const screen = projectPoint ? projectPoint(lng, lat) : null;
      items.push({
        key: `${nearest.id}-${i + 1}`,
        settlementId: nearest.id,
        localId: i + 1,
        name: p.name,
        job: p.job,
        text,
        screen,
        offset: FALLBACK_OFFSETS[i]!,
      });
    }
    return items;
  }, [snapshot, seed, yearFraction, camera.lat, camera.lng, camera.zoom, projectPoint]);

  if (bubbles.length === 0) return null;

  return (
    <div className="bubbles-layer" aria-label="Nearby thoughts and speech">
      {bubbles.map((b) => (
        <button
          key={b.key}
          type="button"
          className="speech-bubble"
          style={
            b.screen
              ? { top: `${b.screen.y}px`, left: `${b.screen.x}px`, transform: 'translate(-50%, -110%)' }
              : { transform: `translate(calc(-50% + ${b.offset.x}px), calc(-50% + ${b.offset.y}px))` }
          }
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
