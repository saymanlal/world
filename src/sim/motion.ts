import { hashSeeds } from './prng';
import type { MacroSnapshot, SettlementState } from './types';

export interface GlobeCarrier {
  id: number;
  lng: number;
  lat: number;
  mode: string;
}

export interface SmokeParticle {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
}

/** Deterministic fractional wrap in [0, 1) that works for negative visualTime (reverse playback). */
export function wrap01(v: number): number {
  const f = v - Math.floor(v);
  return f < 0 ? f + 1 : f;
}

/** Pure function of (seed, routeIndex, visualTime) for moving globe-level trade/travel carriers. */
export function deriveGlobeCarriers(
  seed: number,
  snapshot: MacroSnapshot,
  visualTime: number,
  maxCarriers = 60
): GlobeCarrier[] {
  const byId = new Map<number, SettlementState>();
  for (const s of snapshot.settlements) byId.set(s.id, s);

  const out: GlobeCarrier[] = [];
  const routes = snapshot.tradeRoutes;
  const count = Math.min(maxCarriers, routes.length);

  for (let i = 0; i < count; i++) {
    const tr = routes[i]!;
    const a = byId.get(tr.fromId);
    const b = byId.get(tr.toId);
    if (!a || !b) continue;

    const phaseOffset = (hashSeeds(seed, i, tr.fromId, tr.toId) % 1000) / 1000;
    const speed =
      tr.mode === 'air'
        ? 0.22
        : tr.mode === 'rail'
          ? 0.14
          : tr.mode === 'ship'
            ? 0.09
            : 0.06;
    const dir = (i & 1) === 0 ? 1 : -1;
    const u = wrap01(phaseOffset + visualTime * speed * dir);
    // Ping-pong along route
    const t = u < 0.5 ? u * 2 : 2 - u * 2;

    out.push({
      id: i + 1,
      lng: a.lng + (b.lng - a.lng) * t,
      lat: a.lat + (b.lat - a.lat) * t,
      mode: tr.mode,
    });
  }

  // If no trade routes yet (very early 10,000 BCE), animate wandering local scout bands around settlements
  if (out.length === 0) {
    const sc = Math.min(24, snapshot.settlements.length);
    for (let i = 0; i < sc; i++) {
      const s = snapshot.settlements[i]!;
      const phase = (hashSeeds(seed, s.id, 0x5c07) % 1000) / 1000;
      const u = wrap01(phase + visualTime * 0.08);
      // Pure triangle-wave diamond orbit (no Math.sin/cos in src/sim)
      const q = u * 4;
      const triX = q < 1 ? 1 - q : q < 2 ? 1 - q : q < 3 ? q - 3 : q - 3;
      const triY = q < 1 ? q : q < 2 ? 2 - q : q < 3 ? 2 - q : q - 4;
      out.push({
        id: 1000 + i,
        lng: s.lng + triX * 0.85,
        lat: s.lat + triY * 0.55,
        mode: 'foot',
      });
    }
  }

  return out;
}

/** Pure function of (seed, settlementId, particleId, visualTime) for rising hearth/chimney smoke. */
export function deriveSmokeParticle(
  seed: number,
  settlementId: number,
  particleId: number,
  visualTime: number
): SmokeParticle {
  const h = hashSeeds(seed, settlementId, particleId, 0x5a04);
  const baseX = ((h % 5) - 2) * 14;
  const baseY = (((h >>> 4) % 5) - 2) * 14;
  const phase = ((h >>> 8) % 1000) / 1000;
  const life = wrap01(phase + visualTime * 0.18);

  return {
    x: baseX + life * 11,
    y: baseY + life * 4,
    z: 6 + life * 28,
    scale: 1.2 + life * 3.8,
    opacity: 0.45 * (1 - life),
  };
}
