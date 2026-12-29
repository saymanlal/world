import { wrap01 } from './motion';
import type { ChronicleEvent, MacroSnapshot } from './types';

export type ActiveEventKind = 'meteor' | 'plague' | 'war' | 'flood' | 'drought' | 'earthquake' | 'volcano';

export interface ActiveEventFx {
  id: string;
  kind: ActiveEventKind;
  title: string;
  warning: string;
  lat: number;
  lng: number;
  severity: number; // 1..3
  phase: 'warning' | 'impact' | 'aftermath' | 'recovery';
  progress: number; // 0..1 within visual sequence
  settlementId?: number;
}

export function classifyEventKind(text: string): ActiveEventKind | null {
  const low = text.toLowerCase();
  if (low.includes('meteor') || low.includes('impact')) return 'meteor';
  if (low.includes('plague') || low.includes('disease') || low.includes('fever')) return 'plague';
  if (low.includes('war') || low.includes('battle') || low.includes('siege') || low.includes('conflict')) return 'war';
  if (low.includes('volcan') || low.includes('ash') || low.includes('eruption')) return 'volcano';
  if (low.includes('quake') || low.includes('earthquake')) return 'earthquake';
  if (low.includes('flood') || low.includes('monsoon') || low.includes('deluge')) return 'flood';
  if (low.includes('drought') || low.includes('famine')) return 'drought';
  return null;
}

const WARNING_TEXT: Record<ActiveEventKind, string> = {
  meteor: 'Bright fireball detected in upper atmosphere — brace for shockwave',
  plague: 'Trade quarantine alert — rising illness along caravan & sea routes',
  war: 'Hostile forces mobilizing along frontier border',
  flood: 'Rising river crest warning — lowland evacuation advised',
  drought: 'Severe soil moisture deficit — harvest collapse risk',
  earthquake: 'Seismic tremor warning — unstable masonry & falling roofs',
  volcano: 'Magma swarm & ash plume — sky darkening downwind',
};

export function deriveActiveEvents(
  snap: MacroSnapshot | null,
  visualTime: number,
  forcedReplay?: { kind: ActiveEventKind; title: string; lat: number; lng: number; severity: number; settlementId?: number } | null
): ActiveEventFx[] {
  const out: ActiveEventFx[] = [];
  const p = wrap01(visualTime * 0.11);
  const phaseFor = (u: number): ActiveEventFx['phase'] =>
    u < 0.18 ? 'warning' : u < 0.48 ? 'impact' : u < 0.78 ? 'aftermath' : 'recovery';

  if (forcedReplay) {
    out.push({
      id: `replay-${forcedReplay.kind}`,
      kind: forcedReplay.kind,
      title: forcedReplay.title,
      warning: WARNING_TEXT[forcedReplay.kind],
      lat: forcedReplay.lat,
      lng: forcedReplay.lng,
      severity: forcedReplay.severity,
      phase: phaseFor(p),
      progress: p,
      settlementId: forcedReplay.settlementId,
    });
  }

  if (!snap) return out;

  // Derive live visual effects from active settlement crises
  for (const s of snap.settlements) {
    if (out.length >= 6) break;
    if (s.diseaseYears > 0) {
      out.push({
        id: `plague-${s.id}`,
        kind: 'plague',
        title: `Plague in ${s.name}`,
        warning: WARNING_TEXT.plague,
        lat: s.lat,
        lng: s.lng,
        severity: Math.min(3, Math.max(1, Math.ceil(s.diseaseYears / 3))),
        phase: phaseFor(wrap01(p + s.id * 0.13)),
        progress: wrap01(p + s.id * 0.13),
        settlementId: s.id,
      });
    } else if (s.warYears > 0) {
      out.push({
        id: `war-${s.id}`,
        kind: 'war',
        title: `Conflict near ${s.name}`,
        warning: WARNING_TEXT.war,
        lat: s.lat,
        lng: s.lng,
        severity: Math.min(3, Math.max(1, Math.ceil(s.warYears / 2))),
        phase: phaseFor(wrap01(p + s.id * 0.17)),
        progress: wrap01(p + s.id * 0.17),
        settlementId: s.id,
      });
    } else if (s.droughtYears > 0) {
      out.push({
        id: `drought-${s.id}`,
        kind: 'drought',
        title: `Drought in ${s.name}`,
        warning: WARNING_TEXT.drought,
        lat: s.lat,
        lng: s.lng,
        severity: Math.min(3, Math.max(1, Math.ceil(s.droughtYears / 3))),
        phase: phaseFor(wrap01(p + s.id * 0.19)),
        progress: wrap01(p + s.id * 0.19),
        settlementId: s.id,
      });
    }
  }

  return out;
}

export function replayTargetFromEvent(ev: ChronicleEvent): {
  kind: ActiveEventKind;
  title: string;
  lat: number;
  lng: number;
  severity: number;
  settlementId?: number;
} | null {
  const kind = classifyEventKind(`${ev.kind} ${ev.title} ${ev.detail}`);
  if (!kind) return null;
  return {
    kind,
    title: ev.title,
    lat: ev.lat,
    lng: ev.lng,
    severity: kind === 'meteor' ? 3 : 2,
    settlementId: ev.settlementId,
  };
}
