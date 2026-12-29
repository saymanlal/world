import type { SettlementState } from '../sim/types';

export interface ActiveChunk {
  settlementId: number;
  signature: string;
  opacity: number;
  distanceSq: number;
}

export interface ChunkStreamUpdate {
  toLoad: SettlementState[];
  toUnload: number[];
  active: ActiveChunk[];
}

export class ChunkStreamer {
  private loaded = new Map<number, ActiveChunk>();
  readonly maxLoaded: number;
  readonly maxLoadPerFrame: number;
  readonly maxDistDegSq: number;

  constructor(maxLoaded = 8, maxLoadPerFrame = 2, maxDistDeg = 12) {
    this.maxLoaded = maxLoaded;
    this.maxLoadPerFrame = maxLoadPerFrame;
    this.maxDistDegSq = maxDistDeg * maxDistDeg;
  }

  update(
    camLat: number,
    camLng: number,
    zoom: number,
    settlements: readonly SettlementState[],
    dtSec: number
  ): ChunkStreamUpdate {
    const toUnload: number[] = [];
    const toLoad: SettlementState[] = [];

    if (zoom < 7.0) {
      for (const id of this.loaded.keys()) toUnload.push(id);
      this.loaded.clear();
      return { toLoad, toUnload, active: [] };
    }

    const candidates: { s: SettlementState; distSq: number; sig: string }[] = [];
    for (const s of settlements) {
      const dLat = s.lat - camLat;
      let dLng = s.lng - camLng;
      if (dLng > 180) dLng -= 360;
      if (dLng < -180) dLng += 360;
      const distSq = dLat * dLat + dLng * dLng;
      if (distSq <= this.maxDistDegSq) {
        const sig = `${s.tier}:${s.techIds.length}:${s.coinage ? 1 : 0}`;
        candidates.push({ s, distSq, sig });
      }
    }

    // Nearest first
    candidates.sort((a, b) => a.distSq - b.distSq);
    const desired = candidates.slice(0, this.maxLoaded);
    const desiredIds = new Set(desired.map((d) => d.s.id));

    for (const id of this.loaded.keys()) {
      if (!desiredIds.has(id)) {
        toUnload.push(id);
        this.loaded.delete(id);
      }
    }

    let loads = 0;
    for (const d of desired) {
      const existing = this.loaded.get(d.s.id);
      if (!existing || existing.signature !== d.sig) {
        if (loads < this.maxLoadPerFrame) {
          toLoad.push(d.s);
          this.loaded.set(d.s.id, {
            settlementId: d.s.id,
            signature: d.sig,
            opacity: existing ? existing.opacity : 0.05,
            distanceSq: d.distSq,
          });
          loads++;
        }
      } else {
        existing.distanceSq = d.distSq;
        existing.opacity = Math.min(1, existing.opacity + dtSec * 2.5);
      }
    }

    return {
      toLoad,
      toUnload,
      active: Array.from(this.loaded.values()),
    };
  }

  getActiveCount(): number {
    return this.loaded.size;
  }

  clear(): void {
    this.loaded.clear();
  }
}
