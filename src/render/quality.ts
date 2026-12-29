export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityBudget {
  tier: QualityTier;
  maxBuildings: number;
  maxPeople: number;
  maxAnimals: number;
  maxParticles: number;
  detailedHumans: boolean;
}

const BUDGETS: Record<QualityTier, QualityBudget> = {
  high: { tier: 'high', maxBuildings: 120, maxPeople: 220, maxAnimals: 64, maxParticles: 160, detailedHumans: true },
  medium: { tier: 'medium', maxBuildings: 76, maxPeople: 120, maxAnimals: 36, maxParticles: 90, detailedHumans: true },
  low: { tier: 'low', maxBuildings: 42, maxPeople: 60, maxAnimals: 18, maxParticles: 40, detailedHumans: false },
};

export class AdaptiveQualityController {
  private samples: number[] = [];
  private tier: QualityTier = 'high';
  private lastAdjust = 0;

  pushFrame(dtSec: number, nowMs: number): QualityBudget {
    if (dtSec > 0 && dtSec < 0.5) {
      this.samples.push(1 / dtSec);
      if (this.samples.length > 45) this.samples.shift();
    }
    if (nowMs - this.lastAdjust > 1800 && this.samples.length >= 20) {
      const avg = this.getFps();
      if (avg < 38 && this.tier !== 'low') {
        this.tier = this.tier === 'high' ? 'medium' : 'low';
        this.lastAdjust = nowMs;
      } else if (avg > 54 && this.tier !== 'high') {
        this.tier = this.tier === 'low' ? 'medium' : 'high';
        this.lastAdjust = nowMs;
      }
    }
    return BUDGETS[this.tier];
  }

  getFps(): number {
    if (this.samples.length === 0) return 60;
    let sum = 0;
    for (const v of this.samples) sum += v;
    return Math.round(sum / this.samples.length);
  }

  getBudget(): QualityBudget {
    return BUDGETS[this.tier];
  }
}
