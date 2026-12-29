import { hashSeeds } from './prng';
import { wrap01 } from './motion';
import type { MacroSnapshot, SettlementState } from './types';

export type VehicleMode = 'cart' | 'car' | 'train' | 'ship' | 'plane';
export type FlightPhase = 'taxi' | 'climb' | 'cruise' | 'land' | 'moving' | 'stopped';

export interface ActiveVehicle {
  id: number;
  mode: VehicleMode;
  originId: number;
  destId: number;
  originName: string;
  destName: string;
  lng: number;
  lat: number;
  altMeters: number;
  headingDeg: number;
  progress: number; // 0..1
  phase: FlightPhase;
  cargo: string;
  passengers: number;
  speedKmh: number;
}

const CARGO_BY_MODE: Record<VehicleMode, readonly string[]> = {
  cart: ['Grain & pottery', 'Timber & wool', 'Spices & copper', 'Salt & olive oil'],
  car: ['Consumer goods', 'Tools & produce', 'Mail & parts', 'Commuters'],
  train: ['Coal & steel', 'Grain freight', 'Machinery', 'Intercity passengers'],
  ship: ['Silk & ceramics', 'Timber & ore', 'Containers', 'Grain & spice'],
  plane: ['Air mail & electronics', 'Medical supplies', 'Express cargo', 'Passengers'],
};

/** Pure deterministic integer-safe approx atan2 heading in degrees without Math transcendental calls. */
function approxHeadingDeg(dLng: number, dLat: number): number {
  const ax = Math.abs(dLng);
  const ay = Math.abs(dLat);
  const sum = ax + ay;
  if (sum < 1e-9) return 0;
  let deg = (ax / sum) * 90;
  if (dLat < 0) deg = 180 - deg;
  if (dLng < 0) deg = -deg;
  return ((Math.round(deg) % 360) + 360) % 360;
}

function techAvailable(mode: VehicleMode, snap: MacroSnapshot): boolean {
  const has = (t: string) => snap.settlements.some((s) => s.techIds.includes(t));
  if (mode === 'plane') return has('aviation') || has('flight') || snap.year >= 1915;
  if (mode === 'train') return has('steam') || has('rail') || snap.year >= 1825;
  if (mode === 'car') return has('electricity') || has('combustion') || snap.year >= 1895;
  if (mode === 'ship') return has('sailing') || has('navigation') || has('bronze') || snap.year >= -3500;
  return has('wheel') || has('farming') || snap.year >= -4500;
}

/** Deterministic route offset curvature (water detour for ships, parabolic arc for great-circle planes). */
export function sampleRoutePoint(
  a: { lng: number; lat: number },
  b: { lng: number; lat: number },
  t: number,
  mode: VehicleMode,
  routeSeed: number
): { lng: number; lat: number; altMeters: number; phase: FlightPhase } {
  const linLng = a.lng + (b.lng - a.lng) * t;
  const linLat = a.lat + (b.lat - a.lat) * t;
  // Triangle-arc peak (4*t*(1-t)) reaches 1 at midpoint, 0 at endpoints — zero Math.sin in src/sim
  const arc = 4 * t * (1 - t);

  if (mode === 'plane') {
    const sign = (routeSeed & 1) === 0 ? 1 : -1;
    const poleCurve = Math.min(18, Math.abs(b.lng - a.lng) * 0.14) * sign;
    const phase: FlightPhase =
      t < 0.06 || t > 0.94 ? 'taxi'
      : t < 0.18 ? 'climb'
      : t > 0.82 ? 'land'
      : 'cruise';
    const altMeters = phase === 'taxi' ? 12 : Math.round(arc * 10500);
    return { lng: linLng, lat: Math.max(-82, Math.min(82, linLat + arc * poleCurve)), altMeters, phase };
  }

  if (mode === 'ship') {
    // Curve gently into open water lane away from direct inland chord
    const dx = b.lng - a.lng;
    const dy = b.lat - a.lat;
    const len = Math.max(0.5, Math.abs(dx) + Math.abs(dy));
    const side = (routeSeed & 1) === 0 ? 1 : -1;
    const curve = Math.min(8, len * 0.12) * arc * side;
    const nx = -dy / len;
    const ny = dx / len;
    return { lng: linLng + nx * curve, lat: Math.max(-80, Math.min(80, linLat + ny * curve)), altMeters: 0, phase: 'moving' };
  }

  // Gentle terrain-follow bend for roads/rail
  const bend = ((routeSeed % 5) - 2) * 0.18 * arc;
  const stopped = mode === 'car' || mode === 'cart' ? (t > 0.46 && t < 0.5) : false;
  return { lng: linLng + bend, lat: linLat - bend * 0.6, altMeters: 0, phase: stopped ? 'stopped' : 'moving' };
}

export function deriveActiveVehicles(
  seed: number,
  snap: MacroSnapshot,
  visualTime: number,
  maxVehicles = 80
): ActiveVehicle[] {
  const out: ActiveVehicle[] = [];
  const byId = new Map<number, SettlementState>();
  for (const s of snap.settlements) byId.set(s.id, s);

  const routes = snap.tradeRoutes;
  const canShip = techAvailable('ship', snap);
  const canTrain = techAvailable('train', snap);
  const canPlane = techAvailable('plane', snap);
  const canCar = techAvailable('car', snap);
  const canCart = techAvailable('cart', snap);

  let vid = 1;
  const count = Math.min(routes.length, maxVehicles);
  for (let i = 0; i < count; i++) {
    const tr = routes[i]!;
    const a = byId.get(tr.fromId);
    const b = byId.get(tr.toId);
    if (!a || !b) continue;

    let mode: VehicleMode = 'cart';
    if (tr.mode === 'air' && canPlane) mode = 'plane';
    else if (tr.mode === 'rail' && canTrain) mode = 'train';
    else if (tr.mode === 'ship' && canShip) mode = 'ship';
    else if (canCar && (a.tier === 'city' || a.tier === 'metropolis')) mode = 'car';
    else if (canCart) mode = 'cart';
    else continue;

    const rSeed = hashSeeds(seed, i, a.id, b.id);
    const speed =
      mode === 'plane' ? 0.18
      : mode === 'train' ? 0.11
      : mode === 'ship' ? 0.065
      : mode === 'car' ? 0.095
      : 0.045;
    const dir = (i & 1) === 0 ? 1 : -1;
    const u = wrap01(((rSeed % 1000) / 1000) + visualTime * speed * dir);
    const forward = u < 0.5;
    const t = forward ? u * 2 : 2 - u * 2;
    const pt = sampleRoutePoint(a, b, t, mode, rSeed);
    const ptNext = sampleRoutePoint(a, b, Math.min(1, t + 0.02), mode, rSeed);

    const origin = forward ? a : b;
    const dest = forward ? b : a;
    const cargoes = CARGO_BY_MODE[mode];
    out.push({
      id: vid++,
      mode,
      originId: origin.id,
      destId: dest.id,
      originName: origin.name,
      destName: dest.name,
      lng: pt.lng,
      lat: pt.lat,
      altMeters: pt.altMeters,
      headingDeg: approxHeadingDeg(
        forward ? ptNext.lng - pt.lng : pt.lng - ptNext.lng,
        forward ? ptNext.lat - pt.lat : pt.lat - ptNext.lat
      ),
      progress: t,
      phase: pt.phase,
      cargo: cargoes[rSeed % cargoes.length]!,
      passengers:
        mode === 'plane' ? 40 + (rSeed % 180)
        : mode === 'train' ? 60 + (rSeed % 240)
        : mode === 'ship' ? 12 + (rSeed % 80)
        : mode === 'car' ? 1 + (rSeed % 4)
        : 1 + (rSeed % 3),
      speedKmh:
        mode === 'plane' ? (pt.phase === 'taxi' ? 28 : 840)
        : mode === 'train' ? 110
        : mode === 'ship' ? 32
        : mode === 'car' ? (pt.phase === 'stopped' ? 0 : 65)
        : 14,
    });
  }

  // Fallback global explorer ships/caravans when very early in timeline
  if (out.length === 0 && snap.settlements.length >= 2) {
    const sc = Math.min(12, Math.floor(snap.settlements.length / 2));
    for (let i = 0; i < sc; i++) {
      const a = snap.settlements[i]!;
      const b = snap.settlements[(i + 1) % snap.settlements.length]!;
      const rSeed = hashSeeds(seed, a.id, b.id, 0x771);
      const u = wrap01(((rSeed % 1000) / 1000) + visualTime * 0.05);
      const t = u < 0.5 ? u * 2 : 2 - u * 2;
      const mode: VehicleMode = canShip && (i % 3 === 0) ? 'ship' : 'cart';
      const pt = sampleRoutePoint(a, b, t, mode, rSeed);
      out.push({
        id: vid++,
        mode,
        originId: a.id,
        destId: b.id,
        originName: a.name,
        destName: b.name,
        lng: pt.lng,
        lat: pt.lat,
        altMeters: pt.altMeters,
        headingDeg: approxHeadingDeg(b.lng - a.lng, b.lat - a.lat),
        progress: t,
        phase: pt.phase,
        cargo: CARGO_BY_MODE[mode][rSeed % 4]!,
        passengers: mode === 'ship' ? 14 : 4,
        speedKmh: mode === 'ship' ? 18 : 8,
      });
    }
  }

  return out;
}

export function buildRouteGeoJsonLines(
  snap: MacroSnapshot,
  seed: number
): { fromId: number; toId: number; mode: VehicleMode; coords: [number, number][] }[] {
  const byId = new Map<number, SettlementState>();
  for (const s of snap.settlements) byId.set(s.id, s);
  const out: { fromId: number; toId: number; mode: VehicleMode; coords: [number, number][] }[] = [];

  for (let i = 0; i < snap.tradeRoutes.length; i++) {
    const tr = snap.tradeRoutes[i]!;
    const a = byId.get(tr.fromId);
    const b = byId.get(tr.toId);
    if (!a || !b) continue;
    const mode: VehicleMode =
      tr.mode === 'air' ? 'plane' : tr.mode === 'rail' ? 'train' : tr.mode === 'ship' ? 'ship' : 'cart';
    const rSeed = hashSeeds(seed, i, a.id, b.id);
    const steps = mode === 'plane' || mode === 'ship' ? 12 : 6;
    const coords: [number, number][] = [];
    for (let k = 0; k <= steps; k++) {
      const pt = sampleRoutePoint(a, b, k / steps, mode, rSeed);
      coords.push([pt.lng, pt.lat]);
    }
    out.push({ fromId: a.id, toId: b.id, mode, coords });
  }
  return out;
}
